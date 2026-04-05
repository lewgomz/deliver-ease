import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { StopsController } from './stops.controller';
import { StopsService } from './stops.service';

const mockStopsService = {
  findOne: jest.fn(),
  arrive: jest.fn(),
  complete: jest.fn(),
  skip: jest.fn(),
  uploadPhoto: jest.fn(),
  getPackages: jest.fn(),
};

const mockUser = { id: 'user-1', email: 'driver@example.com' };

describe('StopsController', () => {
  let controller: StopsController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [StopsController],
      providers: [{ provide: StopsService, useValue: mockStopsService }],
    }).compile();

    controller = module.get<StopsController>(StopsController);
  });

  describe('findOne()', () => {
    it('delegates to StopsService.findOne', async () => {
      mockStopsService.findOne.mockResolvedValue({ id: 'stop-1' });

      const result = await controller.findOne('stop-1', mockUser as never);

      expect(mockStopsService.findOne).toHaveBeenCalledWith('stop-1', 'user-1');
      expect(result.id).toBe('stop-1');
    });
  });

  describe('arrive()', () => {
    it('delegates to StopsService.arrive', async () => {
      mockStopsService.arrive.mockResolvedValue({ status: 'ARRIVED' });

      const result = await controller.arrive('stop-1', mockUser as never);

      expect(mockStopsService.arrive).toHaveBeenCalledWith('stop-1', 'user-1');
      expect(result.status).toBe('ARRIVED');
    });
  });

  describe('complete()', () => {
    it('delegates to StopsService.complete with force=false by default', async () => {
      mockStopsService.complete.mockResolvedValue({ status: 'COMPLETED' });

      await controller.complete('stop-1', undefined, mockUser as never);

      expect(mockStopsService.complete).toHaveBeenCalledWith('stop-1', 'user-1', false);
    });

    it('passes force=true when query param is "true"', async () => {
      mockStopsService.complete.mockResolvedValue({ status: 'COMPLETED' });

      await controller.complete('stop-1', 'true', mockUser as never);

      expect(mockStopsService.complete).toHaveBeenCalledWith('stop-1', 'user-1', true);
    });
  });

  describe('skip()', () => {
    it('delegates to StopsService.skip with dto', async () => {
      const dto = { reason: 'no_access', note: 'Gate locked' };
      mockStopsService.skip.mockResolvedValue({ status: 'SKIPPED' });

      await controller.skip('stop-1', dto as never, mockUser as never);

      expect(mockStopsService.skip).toHaveBeenCalledWith('stop-1', 'user-1', dto);
    });
  });

  describe('uploadPhoto()', () => {
    it('delegates to StopsService.uploadPhoto with file', async () => {
      const file = { buffer: Buffer.from('img'), mimetype: 'image/jpeg' } as Express.Multer.File;
      mockStopsService.uploadPhoto.mockResolvedValue({ photoUrl: '/uploads/photo.jpg' });

      const result = await controller.uploadPhoto('stop-1', file, mockUser as never);

      expect(mockStopsService.uploadPhoto).toHaveBeenCalledWith('stop-1', 'user-1', file);
      expect(result.photoUrl).toBe('/uploads/photo.jpg');
    });

    it('throws BadRequestException when no file provided', () => {
      expect(() => controller.uploadPhoto('stop-1', undefined as never, mockUser as never)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('getPackages()', () => {
    it('delegates to StopsService.getPackages', async () => {
      mockStopsService.getPackages.mockResolvedValue([{ id: 'pkg-1' }]);

      const result = await controller.getPackages('stop-1', mockUser as never);

      expect(mockStopsService.getPackages).toHaveBeenCalledWith('stop-1', 'user-1');
      expect(result).toHaveLength(1);
    });
  });
});
