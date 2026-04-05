import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private readonly redis: Redis;

  constructor(private readonly config: ConfigService) {
    const redisUrl = this.config.getOrThrow<string>('REDIS_URL');
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error', err.message);
    });

    this.redis.connect().catch((err) => {
      this.logger.error('Redis initial connection failed', err.message);
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => {
      /* swallow close errors */
    });
  }

  async getOrSet<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    try {
      const cached = await this.redis.get(key);
      if (cached !== null) {
        return JSON.parse(cached) as T;
      }
    } catch (err) {
      this.logger.warn(`Cache read failed for key=${key}, falling through to source`, (err as Error).message);
    }

    const result = await fn();

    try {
      const ttlSeconds = Math.max(1, Math.ceil(ttlMs / 1000));
      await this.redis.set(key, JSON.stringify(result), 'EX', ttlSeconds);
    } catch (err) {
      this.logger.warn(`Cache write failed for key=${key}`, (err as Error).message);
    }

    return result;
  }

  async invalidate(pattern: string): Promise<void> {
    try {
      const keys = await this.redis.keys(pattern);
      if (keys.length > 0) {
        await this.redis.del(...keys);
        this.logger.debug(`Invalidated ${keys.length} cache key(s) matching ${pattern}`);
      }
    } catch (err) {
      this.logger.warn(`Cache invalidation failed for pattern=${pattern}`, (err as Error).message);
    }
  }

  async ping(): Promise<boolean> {
    try {
      const result = await this.redis.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }
}
