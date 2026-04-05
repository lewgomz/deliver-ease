import { Test, TestingModule } from '@nestjs/testing';
import { PackagesController } from './packages.controller';
import { PackagesService } from './packages.service';

const mockPackagesService = {
  scan: jest.fn(),
  scanByBarcode: jest.fn(),
};

const mockUser = { id: 'user-1', email: 'driver@example.com' };

describe('PackagesController', () => {
  let controller: PackagesController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PackagesController],
      providers: [{ provide: PackagesService, useValue: mockPackagesService }],
    }).compile();

    controller = module.get<PackagesController>(PackagesController);
  });

  describe('scan()', () => {
    it('delegates to PackagesService.scan with id and user', async () => {
      mockPackagesService.scan.mockResolvedValue({ id: 'pkg-1', status: 'SCANNED' });

      const result = await controller.scan('pkg-1', mockUser as never);

      expect(mockPackagesService.scan).toHaveBeenCalledWith('pkg-1', 'user-1');
      expect(result.status).toBe('SCANNED');
    });
  });

  describe('scanByBarcode()', () => {
    it('delegates to PackagesService.scanByBarcode with barcode, stopId, and user', async () => {
      const dto = { barcode: 'PKG-001', stopId: 'stop-1' };
      mockPackagesService.scanByBarcode.mockResolvedValue({ id: 'pkg-1', status: 'SCANNED' });

      const result = await controller.scanByBarcode(dto, mockUser as never);

      expect(mockPackagesService.scanByBarcode).toHaveBeenCalledWith('PKG-001', 'stop-1', 'user-1');
      expect(result.status).toBe('SCANNED');
    });
  });
});
