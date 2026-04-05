import { Test, TestingModule } from '@nestjs/testing';
import { HealthCheckService } from '@nestjs/terminus';
import { ConfigService } from '@nestjs/config';
import { HealthController } from './health.controller';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';

const mockHealthCheck = {
  check: jest.fn(),
};

const mockPrisma = {
  $queryRaw: jest.fn(),
};

const mockCache = {
  ping: jest.fn(),
};

const mockConfig = {
  get: jest.fn(),
};

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: HealthCheckService, useValue: mockHealthCheck },
        { provide: PrismaService, useValue: mockPrisma },
        { provide: CacheService, useValue: mockCache },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  describe('check()', () => {
    it('delegates to HealthCheckService.check with indicator functions', async () => {
      const expected = { status: 'ok', details: {} };
      mockHealthCheck.check.mockResolvedValue(expected);

      const result = await controller.check();

      expect(result).toEqual(expected);
      expect(mockHealthCheck.check).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.any(Function),
          expect.any(Function),
          expect.any(Function),
        ]),
      );
    });

    it('passes three health indicators (database, redis, storage)', async () => {
      mockHealthCheck.check.mockResolvedValue({ status: 'ok' });

      await controller.check();

      const indicators = mockHealthCheck.check.mock.calls[0][0];
      expect(indicators).toHaveLength(3);
    });
  });
});
