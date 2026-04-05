import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { JobsModule } from './jobs/jobs.module';
import { StopsModule } from './stops/stops.module';
import { PackagesModule } from './packages/packages.module';
import { HealthModule } from './health/health.module';
import { TasksModule } from './tasks/tasks.module';
import { StorageModule } from './storage/storage.module';
import { CacheModule } from './cache/cache.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { envValidationSchema } from './common/config/env.validation';
import { RATE_LIMITS } from './common/config/constants';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
    }),
    ThrottlerModule.forRoot([
      { ttl: RATE_LIMITS.GLOBAL.ttl, limit: RATE_LIMITS.GLOBAL.limit },
      { ttl: RATE_LIMITS.GLOBAL_HOURLY.ttl, limit: RATE_LIMITS.GLOBAL_HOURLY.limit },
    ]),
    ScheduleModule.forRoot(),
    EventEmitterModule.forRoot(),
    CacheModule,
    PrismaModule,
    AuthModule,
    JobsModule,
    StopsModule,
    PackagesModule,
    HealthModule,
    TasksModule,
    StorageModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
