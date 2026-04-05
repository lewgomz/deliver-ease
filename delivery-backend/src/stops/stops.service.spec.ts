import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { StopsService } from './stops.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { createMockPrisma, createMockStorageService, makeDeliveryStop } from '../../test/factories';

describe('StopsService', () => {
  let service: StopsService;
  let prisma: ReturnType<typeof createMockPrisma>;
  let storage: ReturnType<typeof createMockStorageService>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    storage = createMockStorageService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StopsService,
        { provide: PrismaService, useValue: prisma },
        { provide: StorageService, useValue: storage },
      ],
    }).compile();

    service = module.get<StopsService>(StopsService);
  });

  // -------------------------------------------------------------------------
  // Private helper: findOwnedStop (tested through public methods)
  // -------------------------------------------------------------------------
  describe('ownership validation (findOwnedStop)', () => {
    it('throws NotFoundException when stop does not exist', async () => {
      prisma.deliveryStop.findUnique.mockResolvedValue(null);

      await expect(service.findOne('nonexistent', 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when user does not own the stop', async () => {
      const stop = makeDeliveryStop({ job: { assignedToId: 'other-user', status: 'IN_PROGRESS' } });
      prisma.deliveryStop.findUnique.mockResolvedValue(stop);

      await expect(service.arrive('stop-1', 'user-1')).rejects.toThrow(ForbiddenException);
    });

    it('throws ConflictException when job is not IN_PROGRESS (for methods requiring active job)', async () => {
      const stop = makeDeliveryStop({ job: { assignedToId: 'user-1', status: 'COMPLETED' } });
      prisma.deliveryStop.findUnique.mockResolvedValue(stop);

      await expect(service.arrive('stop-1', 'user-1')).rejects.toThrow(ConflictException);
      await expect(service.arrive('stop-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'job_not_active' }),
      });
    });
  });

  // -------------------------------------------------------------------------
  // findOne()
  // -------------------------------------------------------------------------
  describe('findOne()', () => {
    it('returns stop for owner without requiring active job', async () => {
      const stop = makeDeliveryStop({ job: { assignedToId: 'user-1', status: 'COMPLETED' } });
      prisma.deliveryStop.findUnique.mockResolvedValue(stop);

      const result = await service.findOne('stop-1', 'user-1');

      expect(result).toEqual(stop);
    });
  });

  // -------------------------------------------------------------------------
  // arrive()
  // -------------------------------------------------------------------------
  describe('arrive()', () => {
    it('updates stop to ARRIVED with timestamp', async () => {
      const stop = makeDeliveryStop({ status: 'PENDING' });
      const updated = { ...stop, status: 'ARRIVED', arrivedAt: new Date() };

      prisma.deliveryStop.findUnique.mockResolvedValue(stop);
      prisma.deliveryStop.update.mockResolvedValue(updated);

      const result = await service.arrive('stop-1', 'user-1');

      expect(result.status).toBe('ARRIVED');
      expect(prisma.deliveryStop.update).toHaveBeenCalledWith({
        where: { id: 'stop-1' },
        data: { status: 'ARRIVED', arrivedAt: expect.any(Date) },
      });
    });

    it('is idempotent for already ARRIVED stop', async () => {
      const stop = makeDeliveryStop({ status: 'ARRIVED' });
      prisma.deliveryStop.findUnique.mockResolvedValue(stop);

      const result = await service.arrive('stop-1', 'user-1');

      expect(result).toEqual(stop);
      expect(prisma.deliveryStop.update).not.toHaveBeenCalled();
    });

    it('is idempotent for COMPLETED stop', async () => {
      const stop = makeDeliveryStop({ status: 'COMPLETED' });
      prisma.deliveryStop.findUnique.mockResolvedValue(stop);

      const result = await service.arrive('stop-1', 'user-1');

      expect(result).toEqual(stop);
      expect(prisma.deliveryStop.update).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // complete()
  // -------------------------------------------------------------------------
  describe('complete()', () => {
    it('marks stop as COMPLETED when all packages are scanned', async () => {
      const stop = makeDeliveryStop({ status: 'ARRIVED' });
      const updated = { ...stop, status: 'COMPLETED', completedAt: new Date() };

      prisma.deliveryStop.findUnique.mockResolvedValue(stop);
      prisma.package.count.mockResolvedValue(0); // no pending packages
      prisma.deliveryStop.update.mockResolvedValue(updated);

      const result = await service.complete('stop-1', 'user-1');

      expect(result.status).toBe('COMPLETED');
    });

    it('throws ConflictException when pending packages exist (force=false)', async () => {
      const stop = makeDeliveryStop({ status: 'ARRIVED' });
      prisma.deliveryStop.findUnique.mockResolvedValue(stop);
      prisma.package.count.mockResolvedValue(3);

      await expect(service.complete('stop-1', 'user-1')).rejects.toThrow(ConflictException);
      await expect(service.complete('stop-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'packages_not_scanned' }),
      });
    });

    it('auto-marks pending packages when force=true', async () => {
      const stop = makeDeliveryStop({ status: 'ARRIVED' });
      const updated = { ...stop, status: 'COMPLETED' };

      prisma.deliveryStop.findUnique.mockResolvedValue(stop);
      prisma.package.updateMany.mockResolvedValue({ count: 3 });
      prisma.deliveryStop.update.mockResolvedValue(updated);

      await service.complete('stop-1', 'user-1', true);

      expect(prisma.package.updateMany).toHaveBeenCalledWith({
        where: { stopId: 'stop-1', status: 'PENDING' },
        data: { status: 'DELIVERED', scannedAt: expect.any(Date) },
      });
    });

    it('auto-arrives a PENDING stop before completing', async () => {
      const stop = makeDeliveryStop({ status: 'PENDING' });
      const updated = { ...stop, status: 'COMPLETED' };

      prisma.deliveryStop.findUnique.mockResolvedValue(stop);
      prisma.deliveryStop.update.mockResolvedValue(updated);
      prisma.package.count.mockResolvedValue(0);

      await service.complete('stop-1', 'user-1');

      // First update: auto-arrive
      expect(prisma.deliveryStop.update).toHaveBeenCalledWith({
        where: { id: 'stop-1' },
        data: { status: 'ARRIVED', arrivedAt: expect.any(Date) },
      });
      // Second update: complete
      expect(prisma.deliveryStop.update).toHaveBeenCalledWith({
        where: { id: 'stop-1' },
        data: { status: 'COMPLETED', completedAt: expect.any(Date) },
      });
    });

    it('is idempotent for already COMPLETED stop', async () => {
      const stop = makeDeliveryStop({ status: 'COMPLETED' });
      prisma.deliveryStop.findUnique.mockResolvedValue(stop);

      const result = await service.complete('stop-1', 'user-1');

      expect(result).toEqual(stop);
      expect(prisma.deliveryStop.update).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // skip()
  // -------------------------------------------------------------------------
  describe('skip()', () => {
    it('marks stop as SKIPPED with reason and note', async () => {
      const stop = makeDeliveryStop({ status: 'PENDING' });
      const updated = { ...stop, status: 'SKIPPED', skipReason: 'no_access', skipNote: 'Gate locked' };

      prisma.deliveryStop.findUnique.mockResolvedValue(stop);
      prisma.deliveryStop.update.mockResolvedValue(updated);

      const result = await service.skip('stop-1', 'user-1', { reason: 'no_access', note: 'Gate locked' });

      expect(result.status).toBe('SKIPPED');
      expect(prisma.deliveryStop.update).toHaveBeenCalledWith({
        where: { id: 'stop-1' },
        data: expect.objectContaining({
          status: 'SKIPPED',
          skippedAt: expect.any(Date),
          skipReason: 'no_access',
          skipNote: 'Gate locked',
        }),
      });
    });

    it('throws ConflictException when trying to skip a COMPLETED stop', async () => {
      const stop = makeDeliveryStop({ status: 'COMPLETED' });
      prisma.deliveryStop.findUnique.mockResolvedValue(stop);

      await expect(
        service.skip('stop-1', 'user-1', { reason: 'no_access' }),
      ).rejects.toThrow(ConflictException);
      await expect(
        service.skip('stop-1', 'user-1', { reason: 'no_access' }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'invalid_status' }),
      });
    });

    it('is idempotent for already SKIPPED stop', async () => {
      const stop = makeDeliveryStop({ status: 'SKIPPED' });
      prisma.deliveryStop.findUnique.mockResolvedValue(stop);

      const result = await service.skip('stop-1', 'user-1', { reason: 'no_access' });

      expect(result).toEqual(stop);
      expect(prisma.deliveryStop.update).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // uploadPhoto()
  // -------------------------------------------------------------------------
  describe('uploadPhoto()', () => {
    it('delegates to StorageService and updates stop photoUrl', async () => {
      const stop = makeDeliveryStop();
      const updated = { ...stop, photoUrl: '/uploads/stop-1-12345.jpg' };
      const file = {
        buffer: Buffer.from('image-data'),
        mimetype: 'image/jpeg',
        originalname: 'photo.jpg',
      } as Express.Multer.File;

      prisma.deliveryStop.findUnique.mockResolvedValue(stop);
      storage.uploadFile.mockResolvedValue('/uploads/stop-1-12345.jpg');
      prisma.deliveryStop.update.mockResolvedValue(updated);

      const result = await service.uploadPhoto('stop-1', 'user-1', file);

      expect(storage.uploadFile).toHaveBeenCalledWith(
        file.buffer,
        expect.stringContaining('stop-1'),
        'image/jpeg',
      );
      expect(result.photoUrl).toBe('/uploads/stop-1-12345.jpg');
    });
  });

  // -------------------------------------------------------------------------
  // getPackages()
  // -------------------------------------------------------------------------
  describe('getPackages()', () => {
    it('returns packages for an owned stop (no requireActiveJob)', async () => {
      const stop = makeDeliveryStop({ job: { assignedToId: 'user-1', status: 'COMPLETED' } });
      const packages = [
        { id: 'pkg-1', barcode: 'ABC', status: 'DELIVERED' },
        { id: 'pkg-2', barcode: 'DEF', status: 'PENDING' },
      ];

      prisma.deliveryStop.findUnique.mockResolvedValue(stop);
      prisma.package.findMany.mockResolvedValue(packages);

      const result = await service.getPackages('stop-1', 'user-1');

      expect(result).toHaveLength(2);
      expect(prisma.package.findMany).toHaveBeenCalledWith({ where: { stopId: 'stop-1' } });
    });
  });
});
