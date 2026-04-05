import * as crypto from 'crypto';

// ---------------------------------------------------------------------------
// Hash utility
// ---------------------------------------------------------------------------

export const sha256 = (value: string): string =>
  crypto.createHash('sha256').update(value).digest('hex');

// ---------------------------------------------------------------------------
// Data factories
// ---------------------------------------------------------------------------

export const makeUser = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  email: 'driver@example.com',
  fullName: 'John Doe',
  phone: '+1234567890',
  password: 'hashed-password',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  ...overrides,
});

export const makeTokenRecord = (overrides: Record<string, unknown> = {}) => ({
  id: 'tok-1',
  userId: 'user-1',
  token: sha256('jti-abc'),
  expiresAt: new Date(Date.now() + 86_400_000),
  revokedAt: null,
  createdAt: new Date(),
  ...overrides,
});

export const makeJob = (overrides: Record<string, unknown> = {}) => ({
  id: 'job-1',
  status: 'AVAILABLE',
  assignedToId: null,
  payAmount: 50,
  scheduledStart: new Date('2026-04-10T08:00:00Z'),
  scheduledEnd: new Date('2026-04-10T10:00:00Z'),
  totalStops: 5,
  totalPackages: 20,
  pickupAddress: '123 Main St',
  estimatedDurationMinutes: 120,
  acceptedAt: null,
  startedAt: null,
  completedAt: null,
  expiresAt: new Date('2026-04-09T23:59:59Z'),
  ...overrides,
});

export const makeStop = (overrides: Record<string, unknown> = {}) => ({
  id: 'stop-1',
  jobId: 'job-1',
  stopOrder: 1,
  status: 'COMPLETED',
  address: '456 Elm St',
  arrivedAt: null,
  completedAt: null,
  skippedAt: null,
  skipReason: null,
  skipNote: null,
  photoUrl: null,
  _count: { packages: 3 },
  ...overrides,
});

export const makeDeliveryStop = (overrides: Record<string, unknown> = {}) => ({
  id: 'stop-1',
  jobId: 'job-1',
  stopOrder: 1,
  status: 'PENDING',
  address: '456 Elm St',
  arrivedAt: null,
  completedAt: null,
  skippedAt: null,
  skipReason: null,
  skipNote: null,
  photoUrl: null,
  job: { assignedToId: 'user-1', status: 'IN_PROGRESS' },
  ...overrides,
});

export const makePackage = (overrides: Record<string, unknown> = {}) => ({
  id: 'pkg-1',
  stopId: 'stop-1',
  barcode: 'PKG-001-ABC',
  status: 'PENDING',
  scannedAt: null,
  job: { assignedToId: 'user-1', status: 'IN_PROGRESS' },
  ...overrides,
});

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

export const createMockPrisma = () => {
  const mock = {
    user: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    refreshToken: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    job: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      aggregate: jest.fn(),
    },
    deliveryStop: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    package: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };

  mock.$transaction.mockImplementation(async (cb: (tx: typeof mock) => Promise<unknown>) => cb(mock));

  return mock;
};

export const createMockEventEmitter = () => ({
  emit: jest.fn(),
});

export const createMockCacheService = () => ({
  getOrSet: jest.fn(async (_key: string, _ttl: number, fn: () => Promise<unknown>) => fn()),
  invalidate: jest.fn(),
  ping: jest.fn().mockResolvedValue(true),
});

export const createMockConfig = (overrides: Record<string, string> = {}) => {
  const defaults: Record<string, string> = {
    JWT_ACCESS_EXPIRY: '15m',
    JWT_REFRESH_EXPIRY: '30d',
    JWT_ACCESS_SECRET: 'access-secret',
    JWT_REFRESH_SECRET: 'refresh-secret',
    REDIS_URL: 'redis://localhost:6379',
    STORAGE_PROVIDER: 'local',
    STORAGE_LOCAL_PATH: './uploads',
    ...overrides,
  };

  return {
    get: jest.fn((key: string, fallback?: string) => defaults[key] ?? fallback),
    getOrThrow: jest.fn((key: string) => {
      if (!defaults[key]) throw new Error(`Missing ${key}`);
      return defaults[key];
    }),
  };
};

export const createMockJwt = () => ({
  sign: jest.fn().mockReturnValue('signed-token'),
  verify: jest.fn(),
});

export const createMockStorageService = () => ({
  uploadFile: jest.fn().mockResolvedValue('/uploads/test-photo.jpg'),
});
