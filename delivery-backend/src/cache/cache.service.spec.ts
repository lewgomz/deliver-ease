import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CacheService } from './cache.service';

// Mock ioredis before any imports that use it
const mockRedisInstance = {
  get: jest.fn(),
  set: jest.fn(),
  keys: jest.fn(),
  del: jest.fn(),
  ping: jest.fn(),
  quit: jest.fn().mockResolvedValue('OK'),
  connect: jest.fn().mockResolvedValue(undefined),
  on: jest.fn(),
};

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => mockRedisInstance);
});

describe('CacheService', () => {
  let service: CacheService;

  beforeEach(async () => {
    jest.clearAllMocks();

    // Re-setup default mocks after clearAllMocks
    mockRedisInstance.quit.mockResolvedValue('OK');
    mockRedisInstance.connect.mockResolvedValue(undefined);

    const mockConfig = {
      get: jest.fn(),
      getOrThrow: jest.fn().mockReturnValue('redis://localhost:6379'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<CacheService>(CacheService);
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  // -------------------------------------------------------------------------
  // getOrSet()
  // -------------------------------------------------------------------------
  describe('getOrSet()', () => {
    it('returns cached value on hit', async () => {
      mockRedisInstance.get.mockResolvedValue(JSON.stringify({ data: 'cached' }));

      const factory = jest.fn();
      const result = await service.getOrSet('key-1', 60_000, factory);

      expect(result).toEqual({ data: 'cached' });
      expect(factory).not.toHaveBeenCalled();
    });

    it('calls factory and caches result on miss', async () => {
      mockRedisInstance.get.mockResolvedValue(null);
      mockRedisInstance.set.mockResolvedValue('OK');

      const factory = jest.fn().mockResolvedValue({ data: 'fresh' });
      const result = await service.getOrSet('key-2', 30_000, factory);

      expect(result).toEqual({ data: 'fresh' });
      expect(factory).toHaveBeenCalledTimes(1);
      expect(mockRedisInstance.set).toHaveBeenCalledWith(
        'key-2',
        JSON.stringify({ data: 'fresh' }),
        'EX',
        30,
      );
    });

    it('converts TTL from ms to seconds with minimum of 1', async () => {
      mockRedisInstance.get.mockResolvedValue(null);
      mockRedisInstance.set.mockResolvedValue('OK');

      const factory = jest.fn().mockResolvedValue('value');
      await service.getOrSet('key', 500, factory);

      expect(mockRedisInstance.set).toHaveBeenCalledWith('key', '"value"', 'EX', 1);
    });

    it('falls back to factory on Redis read error', async () => {
      mockRedisInstance.get.mockRejectedValue(new Error('Connection refused'));
      mockRedisInstance.set.mockResolvedValue('OK');

      const factory = jest.fn().mockResolvedValue('fallback');
      const result = await service.getOrSet('key-3', 60_000, factory);

      expect(result).toBe('fallback');
      expect(factory).toHaveBeenCalledTimes(1);
    });

    it('still returns result when Redis write fails', async () => {
      mockRedisInstance.get.mockResolvedValue(null);
      mockRedisInstance.set.mockRejectedValue(new Error('Write error'));

      const factory = jest.fn().mockResolvedValue('value');
      const result = await service.getOrSet('key-4', 60_000, factory);

      expect(result).toBe('value');
    });
  });

  // -------------------------------------------------------------------------
  // invalidate()
  // -------------------------------------------------------------------------
  describe('invalidate()', () => {
    it('deletes keys matching pattern', async () => {
      mockRedisInstance.keys.mockResolvedValue(['cache:a', 'cache:b']);
      mockRedisInstance.del.mockResolvedValue(2);

      await service.invalidate('cache:*');

      expect(mockRedisInstance.keys).toHaveBeenCalledWith('cache:*');
      expect(mockRedisInstance.del).toHaveBeenCalledWith('cache:a', 'cache:b');
    });

    it('does nothing when no keys match', async () => {
      mockRedisInstance.keys.mockResolvedValue([]);

      await service.invalidate('nonexistent:*');

      expect(mockRedisInstance.del).not.toHaveBeenCalled();
    });

    it('handles Redis error gracefully', async () => {
      mockRedisInstance.keys.mockRejectedValue(new Error('Redis down'));

      // Should not throw
      await expect(service.invalidate('cache:*')).resolves.toBeUndefined();
    });
  });

  // -------------------------------------------------------------------------
  // ping()
  // -------------------------------------------------------------------------
  describe('ping()', () => {
    it('returns true when Redis responds with PONG', async () => {
      mockRedisInstance.ping.mockResolvedValue('PONG');

      const result = await service.ping();

      expect(result).toBe(true);
    });

    it('returns false on Redis error', async () => {
      mockRedisInstance.ping.mockRejectedValue(new Error('Connection refused'));

      const result = await service.ping();

      expect(result).toBe(false);
    });

    it('returns false when Redis responds with unexpected value', async () => {
      mockRedisInstance.ping.mockResolvedValue('NOT_PONG');

      const result = await service.ping();

      expect(result).toBe(false);
    });
  });
});
