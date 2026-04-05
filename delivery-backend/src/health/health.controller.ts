import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  HealthCheckResult,
  HealthIndicatorResult,
} from '@nestjs/terminus';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get()
  @HealthCheck()
  check(): Promise<HealthCheckResult> {
    return this.health.check([
      () => this.checkDatabase(),
      () => this.checkRedis(),
      () => this.checkStorage(),
    ]);
  }

  private async checkDatabase(): Promise<HealthIndicatorResult> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { database: { status: 'up' } };
    } catch {
      return { database: { status: 'down' } };
    }
  }

  private async checkRedis(): Promise<HealthIndicatorResult> {
    try {
      const isHealthy = await this.cache.ping();
      return { redis: { status: isHealthy ? 'up' : 'down' } };
    } catch {
      return { redis: { status: 'down' } };
    }
  }

  private async checkStorage(): Promise<HealthIndicatorResult> {
    const provider = this.config.get<string>('STORAGE_PROVIDER', 'local');

    if (provider === 'supabase') {
      return this.checkSupabaseStorage();
    }

    return { storage: { status: 'up', provider: 'local' } };
  }

  private async checkSupabaseStorage(): Promise<HealthIndicatorResult> {
    try {
      const supabaseUrl = this.config.get<string>('SUPABASE_URL');
      if (!supabaseUrl) {
        return { storage: { status: 'down', provider: 'supabase', reason: 'SUPABASE_URL not configured' } };
      }

      const response = await fetch(`${supabaseUrl}/storage/v1/`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(3000),
      });

      return {
        storage: {
          status: response.ok || response.status === 400 ? 'up' : 'down',
          provider: 'supabase',
        },
      };
    } catch {
      return { storage: { status: 'down', provider: 'supabase' } };
    }
  }
}
