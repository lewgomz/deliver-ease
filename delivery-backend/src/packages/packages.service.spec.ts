import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PackagesService } from './packages.service';
import { PrismaService } from '../prisma/prisma.service';
import { createMockPrisma, makePackage } from '../../test/factories';

describe('PackagesService', () => {
  let service: PackagesService;
  let prisma: ReturnType<typeof createMockPrisma>;

  beforeEach(async () => {
    prisma = createMockPrisma();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PackagesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<PackagesService>(PackagesService);
  });

  // -------------------------------------------------------------------------
  // scan()
  // -------------------------------------------------------------------------
  describe('scan()', () => {
    it('marks package as SCANNED for valid owner', async () => {
      const pkg = makePackage();
      const updated = { ...pkg, status: 'SCANNED', scannedAt: new Date() };

      prisma.package.findUnique.mockResolvedValue(pkg);
      prisma.package.update.mockResolvedValue(updated);

      const result = await service.scan('pkg-1', 'user-1');

      expect(result.status).toBe('SCANNED');
      expect(prisma.package.update).toHaveBeenCalledWith({
        where: { id: 'pkg-1' },
        data: expect.objectContaining({ status: 'SCANNED', scannedAt: expect.any(Date) }),
      });
    });

    it('throws NotFoundException when package does not exist', async () => {
      prisma.package.findUnique.mockResolvedValue(null);

      await expect(service.scan('nonexistent', 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when user does not own the package', async () => {
      const pkg = makePackage({ job: { assignedToId: 'other-user', status: 'IN_PROGRESS' } });
      prisma.package.findUnique.mockResolvedValue(pkg);

      await expect(service.scan('pkg-1', 'user-1')).rejects.toThrow(ForbiddenException);
    });

    it('throws ConflictException when job is not IN_PROGRESS', async () => {
      const pkg = makePackage({ job: { assignedToId: 'user-1', status: 'ACCEPTED' } });
      prisma.package.findUnique.mockResolvedValue(pkg);

      await expect(service.scan('pkg-1', 'user-1')).rejects.toThrow(ConflictException);
      await expect(service.scan('pkg-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'job_not_active' }),
      });
    });

    it('throws ConflictException when package is already SCANNED', async () => {
      const pkg = makePackage({ status: 'SCANNED' });
      prisma.package.findUnique.mockResolvedValue(pkg);

      await expect(service.scan('pkg-1', 'user-1')).rejects.toThrow(ConflictException);
      await expect(service.scan('pkg-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'already_scanned' }),
      });
    });

    it('throws ConflictException when package is already DELIVERED', async () => {
      const pkg = makePackage({ status: 'DELIVERED' });
      prisma.package.findUnique.mockResolvedValue(pkg);

      await expect(service.scan('pkg-1', 'user-1')).rejects.toThrow(ConflictException);
    });
  });

  // -------------------------------------------------------------------------
  // scanByBarcode()
  // -------------------------------------------------------------------------
  describe('scanByBarcode()', () => {
    it('finds package by barcode and marks as SCANNED', async () => {
      const pkg = makePackage({ barcode: 'PKG-001-ABC' });
      const updated = { ...pkg, status: 'SCANNED', scannedAt: new Date() };

      prisma.package.findFirst.mockResolvedValue(pkg);
      prisma.package.update.mockResolvedValue(updated);

      const result = await service.scanByBarcode('PKG-001-ABC', 'stop-1', 'user-1');

      expect(result.status).toBe('SCANNED');
      expect(prisma.package.findFirst).toHaveBeenCalledWith({
        where: { barcode: 'PKG-001-ABC', stopId: 'stop-1' },
        include: { job: { select: { assignedToId: true, status: true } } },
      });
    });

    it('throws NotFoundException when barcode not found in stop', async () => {
      prisma.package.findFirst.mockResolvedValue(null);

      await expect(service.scanByBarcode('UNKNOWN', 'stop-1', 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when user does not own the package', async () => {
      const pkg = makePackage({ job: { assignedToId: 'other-user', status: 'IN_PROGRESS' } });
      prisma.package.findFirst.mockResolvedValue(pkg);

      await expect(service.scanByBarcode('PKG-001-ABC', 'stop-1', 'user-1')).rejects.toThrow(ForbiddenException);
    });

    it('throws ConflictException when package is not PENDING', async () => {
      const pkg = makePackage({ status: 'SCANNED' });
      prisma.package.findFirst.mockResolvedValue(pkg);

      await expect(service.scanByBarcode('PKG-001-ABC', 'stop-1', 'user-1')).rejects.toThrow(ConflictException);
    });
  });
});
