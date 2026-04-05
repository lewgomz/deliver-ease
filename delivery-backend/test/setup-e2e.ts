import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { AppModule } from '../src/app.module';
import * as bcrypt from 'bcrypt';

/**
 * Bootstraps a full NestJS application for E2E tests.
 * Requires Docker Postgres + Redis to be running.
 */
export const createE2EApp = async (): Promise<INestApplication<App>> => {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return app;
};

/**
 * Truncates all tables in the correct order (respecting FK constraints).
 */
export const truncateAll = async (prisma: PrismaService): Promise<void> => {
  await prisma.$transaction([
    prisma.$executeRawUnsafe('DELETE FROM "Package"'),
    prisma.$executeRawUnsafe('DELETE FROM "DeliveryStop"'),
    prisma.$executeRawUnsafe('DELETE FROM "RefreshToken"'),
    prisma.$executeRawUnsafe('DELETE FROM "Job"'),
    prisma.$executeRawUnsafe('DELETE FROM "User"'),
  ]);
};

/**
 * Seeds a test driver user and returns the created user.
 */
export const seedUser = async (
  prisma: PrismaService,
  overrides: Record<string, unknown> = {},
) => {
  const password = await bcrypt.hash('Test1234!', 10);
  return prisma.user.create({
    data: {
      email: 'e2e-driver@example.com',
      fullName: 'E2E Driver',
      phone: '+1000000000',
      password,
      isActive: true,
      ...overrides,
    } as never,
  });
};

/**
 * Seeds a job with stops and packages for E2E testing.
 */
export const seedJob = async (
  prisma: PrismaService,
  overrides: Record<string, unknown> = {},
) => {
  const now = new Date();
  const twoHoursLater = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  return prisma.job.create({
    data: {
      status: 'AVAILABLE',
      payAmount: 50,
      scheduledStart: now,
      scheduledEnd: twoHoursLater,
      totalStops: 2,
      totalPackages: 4,
      pickupAddress: '123 E2E Test St',
      pickupLat: 40.7128,
      pickupLng: -74.006,
      estimatedDurationMinutes: 120,
      expiresAt: twoHoursLater,
      stops: {
        create: [
          {
            stopOrder: 1,
            recipientName: 'Alice',
            address: '456 Stop One Ave',
            lat: 40.72,
            lng: -74.01,
            status: 'PENDING',
            packages: {
              create: [
                { barcode: `E2E-PKG-001-${Date.now()}`, status: 'PENDING' },
                { barcode: `E2E-PKG-002-${Date.now()}`, status: 'PENDING' },
              ],
            },
          },
          {
            stopOrder: 2,
            recipientName: 'Bob',
            address: '789 Stop Two Blvd',
            lat: 40.73,
            lng: -74.02,
            status: 'PENDING',
            packages: {
              create: [
                { barcode: `E2E-PKG-003-${Date.now()}`, status: 'PENDING' },
                { barcode: `E2E-PKG-004-${Date.now()}`, status: 'PENDING' },
              ],
            },
          },
        ],
      },
      ...overrides,
    } as never,
    include: {
      stops: { include: { packages: true }, orderBy: { stopOrder: 'asc' } },
    },
  });
};

/**
 * Seeds a second job for overlap testing.
 */
export const seedOverlappingJob = async (
  prisma: PrismaService,
  baseStart: Date,
  baseEnd: Date,
  overrides: Record<string, unknown> = {},
) =>
  prisma.job.create({
    data: {
      status: 'AVAILABLE',
      payAmount: 75,
      scheduledStart: baseStart,
      scheduledEnd: baseEnd,
      totalStops: 1,
      totalPackages: 1,
      pickupAddress: '321 Overlap St',
      pickupLat: 40.71,
      pickupLng: -74.0,
      estimatedDurationMinutes: 60,
      expiresAt: baseEnd,
      stops: {
        create: [
          {
            stopOrder: 1,
            recipientName: 'Charlie',
            address: '321 Overlap Stop',
            lat: 40.715,
            lng: -74.005,
            status: 'PENDING',
            packages: {
              create: [{ barcode: `E2E-OVERLAP-${Date.now()}`, status: 'PENDING' }],
            },
          },
        ],
      },
      ...overrides,
    } as never,
    include: { stops: { include: { packages: true } } },
  });
