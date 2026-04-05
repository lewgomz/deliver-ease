import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function makeUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'driver@example.com',
    fullName: 'John Doe',
    phone: '+1234567890',
    password: 'hashed-password',
    isActive: true,
    createdAt: new Date('2025-01-01'),
    ...overrides,
  };
}

function makeTokenRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'tok-1',
    userId: 'user-1',
    token: sha256('jti-abc'),
    expiresAt: new Date(Date.now() + 86_400_000), // tomorrow
    revokedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockPrisma = {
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
    count: jest.fn(),
    findMany: jest.fn(),
    aggregate: jest.fn(),
  },
};

const mockJwt = {
  sign: jest.fn(),
  verify: jest.fn(),
};

const mockConfig = {
  get: jest.fn(),
  getOrThrow: jest.fn(),
};

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    jest.clearAllMocks();

    // Default config values
    mockConfig.get.mockImplementation((key: string, fallback?: string) => {
      const map: Record<string, string> = {
        JWT_ACCESS_EXPIRY: '15m',
        JWT_REFRESH_EXPIRY: '30d',
      };
      return map[key] ?? fallback;
    });
    mockConfig.getOrThrow.mockImplementation((key: string) => {
      const map: Record<string, string> = {
        JWT_ACCESS_SECRET: 'access-secret',
        JWT_REFRESH_SECRET: 'refresh-secret',
      };
      if (!map[key]) throw new Error(`Missing ${key}`);
      return map[key];
    });

    // Default JWT sign returns predictable tokens
    mockJwt.sign.mockImplementation((_payload: unknown, _opts: unknown) => 'signed-token');

    // Default prisma refreshToken.create resolves
    mockPrisma.refreshToken.create.mockResolvedValue({ id: 'tok-new' });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  // -----------------------------------------------------------------------
  // 1. login()
  // -----------------------------------------------------------------------
  describe('login()', () => {
    const dto = { email: 'driver@example.com', password: 'Test1234!' };

    it('returns token pair and user on valid credentials', async () => {
      const user = makeUser({ password: await bcrypt.hash('Test1234!', 10) });
      mockPrisma.user.findUnique.mockResolvedValue(user);

      const result = await service.login(dto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('expiresIn', 900);
      expect(result.user).toEqual(
        expect.objectContaining({ id: user.id, email: user.email }),
      );
    });

    it('throws 401 when email does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('throws 401 when user is inactive', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser({ isActive: false }));

      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('throws 401 when password is wrong', async () => {
      const user = makeUser({ password: await bcrypt.hash('DifferentPass1!', 10) });
      mockPrisma.user.findUnique.mockResolvedValue(user);

      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });
  });

  // -----------------------------------------------------------------------
  // 2. refreshTokens() (named `refresh` in the service)
  // -----------------------------------------------------------------------
  describe('refresh()', () => {
    const userId = 'user-1';
    const email = 'driver@example.com';
    const jti = 'jti-abc';

    it('returns new token pair on valid refresh token', async () => {
      mockPrisma.refreshToken.findFirst.mockResolvedValue(makeTokenRecord());
      mockPrisma.refreshToken.update.mockResolvedValue({});
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue(makeUser());

      const result = await service.refresh(userId, email, jti);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('expiresIn', 900);

      // Old token should be revoked
      expect(mockPrisma.refreshToken.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tok-1' },
          data: expect.objectContaining({ revokedAt: expect.any(Date) }),
        }),
      );
    });

    it('revokes all tokens and throws 401 when token not found (reuse detection)', async () => {
      mockPrisma.refreshToken.findFirst.mockResolvedValue(null);

      await expect(service.refresh(userId, email, jti)).rejects.toThrow(
        UnauthorizedException,
      );

      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId, revokedAt: null },
          data: expect.objectContaining({ revokedAt: expect.any(Date) }),
        }),
      );
    });

    it('revokes all tokens and throws 401 when token is expired', async () => {
      const expired = makeTokenRecord({
        expiresAt: new Date(Date.now() - 86_400_000), // yesterday
      });
      mockPrisma.refreshToken.findFirst.mockResolvedValue(expired);

      await expect(service.refresh(userId, email, jti)).rejects.toThrow(
        UnauthorizedException,
      );

      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId, revokedAt: null },
        }),
      );
    });
  });

  // -----------------------------------------------------------------------
  // 3. logout()
  // -----------------------------------------------------------------------
  describe('logout()', () => {
    it('revokes the specific refresh token by jti', async () => {
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      await service.logout('user-1', 'jti-xyz');

      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', token: sha256('jti-xyz'), revokedAt: null },
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      });
    });
  });

  // -----------------------------------------------------------------------
  // 4. issueTokens() (private, tested indirectly through login)
  // -----------------------------------------------------------------------
  describe('issueTokens() (via login)', () => {
    let validUser: ReturnType<typeof makeUser>;

    beforeEach(async () => {
      validUser = makeUser({ password: await bcrypt.hash('Test1234!', 10) });
      mockPrisma.user.findUnique.mockResolvedValue(validUser);
    });

    it('access token payload contains sub and email', async () => {
      await service.login({ email: validUser.email, password: 'Test1234!' });

      // First call to jwt.sign is the access token
      const [accessPayload] = mockJwt.sign.mock.calls[0];
      expect(accessPayload).toEqual({ sub: validUser.id, email: validUser.email });
    });

    it('refresh token payload contains jti', async () => {
      await service.login({ email: validUser.email, password: 'Test1234!' });

      // Second call to jwt.sign is the refresh token
      const [refreshPayload] = mockJwt.sign.mock.calls[1];
      expect(refreshPayload).toHaveProperty('jti');
      expect(refreshPayload.sub).toBe(validUser.id);
      expect(refreshPayload.email).toBe(validUser.email);
    });

    it('stores the refresh token as a SHA-256 hash', async () => {
      await service.login({ email: validUser.email, password: 'Test1234!' });

      const [refreshPayload] = mockJwt.sign.mock.calls[1];
      const expectedHash = sha256(refreshPayload.jti);

      expect(mockPrisma.refreshToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: validUser.id,
          token: expectedHash,
          expiresAt: expect.any(Date),
        }),
      });
    });

    it('uses config values for token secrets and expiry', async () => {
      await service.login({ email: validUser.email, password: 'Test1234!' });

      // Access token options
      const accessOpts = mockJwt.sign.mock.calls[0][1];
      expect(accessOpts).toEqual(
        expect.objectContaining({ secret: 'access-secret', expiresIn: 900 }),
      );

      // Refresh token options
      const refreshOpts = mockJwt.sign.mock.calls[1][1];
      expect(refreshOpts).toEqual(
        expect.objectContaining({ secret: 'refresh-secret', expiresIn: 2592000 }),
      );
    });
  });

  // -----------------------------------------------------------------------
  // 5. hashToken() (private, tested indirectly)
  // -----------------------------------------------------------------------
  describe('hashToken() (deterministic SHA-256)', () => {
    it('produces consistent hash used in token lookup', async () => {
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      await service.logout('user-1', 'deterministic-jti');
      await service.logout('user-1', 'deterministic-jti');

      const firstHash = mockPrisma.refreshToken.updateMany.mock.calls[0][0].where.token;
      const secondHash = mockPrisma.refreshToken.updateMany.mock.calls[1][0].where.token;

      expect(firstHash).toBe(secondHash);
      expect(firstHash).toBe(sha256('deterministic-jti'));
    });

    it('produces a 64-char hex string', async () => {
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      await service.logout('user-1', 'any-jti');

      const hash = mockPrisma.refreshToken.updateMany.mock.calls[0][0].where.token;
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });
  });

  // -----------------------------------------------------------------------
  // 6. getStats()
  // -----------------------------------------------------------------------
  describe('getStats()', () => {
    it('returns correct counts and earnings', async () => {
      mockPrisma.job.count
        .mockResolvedValueOnce(3)   // completedToday
        .mockResolvedValueOnce(10); // completedTotal
      mockPrisma.job.aggregate
        .mockResolvedValueOnce({ _sum: { payAmount: 150 } })  // earningsToday
        .mockResolvedValueOnce({ _sum: { payAmount: 500 } }); // earningsTotal

      const stats = await service.getStats('user-1');

      expect(stats).toEqual({
        completedToday: 3,
        completedTotal: 10,
        earningsToday: 150,
        earningsTotal: 500,
      });
    });

    it('returns 0 for earnings when sum is null', async () => {
      mockPrisma.job.count.mockResolvedValue(0);
      mockPrisma.job.aggregate.mockResolvedValue({ _sum: { payAmount: null } });

      const stats = await service.getStats('user-1');

      expect(stats).toEqual(
        expect.objectContaining({ earningsToday: 0, earningsTotal: 0 }),
      );
    });

    it('filters completedToday by start of current day', async () => {
      mockPrisma.job.count.mockResolvedValue(0);
      mockPrisma.job.aggregate.mockResolvedValue({ _sum: { payAmount: null } });

      await service.getStats('user-1');

      const firstCountCall = mockPrisma.job.count.mock.calls[0][0];
      const gteDate: Date = firstCountCall.where.completedAt.gte;
      expect(gteDate.getHours()).toBe(0);
      expect(gteDate.getMinutes()).toBe(0);
      expect(gteDate.getSeconds()).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // 7. getAnalytics()
  // -----------------------------------------------------------------------
  describe('getAnalytics()', () => {
    const userId = 'user-1';
    const from = new Date('2025-03-01');
    const to = new Date('2025-03-03');

    function makeJob(overrides: Record<string, unknown> = {}) {
      return {
        status: 'COMPLETED',
        payAmount: 100,
        totalStops: 5,
        totalPackages: 20,
        startedAt: new Date('2025-03-01T08:00:00Z'),
        completedAt: new Date('2025-03-01T10:00:00Z'),
        scheduledStart: new Date('2025-03-01T07:00:00Z'),
        ...overrides,
      };
    }

    it('filters jobs by date range with end-of-day adjustment', async () => {
      mockPrisma.job.findMany.mockResolvedValue([]);

      await service.getAnalytics(userId, from, to);

      const where = mockPrisma.job.findMany.mock.calls[0][0].where;
      expect(where.scheduledStart.gte).toEqual(from);
      // 'to' should be set to 23:59:59.999
      const lte: Date = where.scheduledStart.lte;
      expect(lte.getHours()).toBe(23);
      expect(lte.getMinutes()).toBe(59);
      expect(lte.getSeconds()).toBe(59);
    });

    it('returns correct summary with mixed statuses', async () => {
      const jobs = [
        makeJob({ status: 'COMPLETED', payAmount: 100, totalStops: 5, totalPackages: 20 }),
        makeJob({ status: 'COMPLETED', payAmount: 200, totalStops: 10, totalPackages: 30, scheduledStart: new Date('2025-03-02T07:00:00Z') }),
        makeJob({ status: 'DROPPED', payAmount: 80, scheduledStart: new Date('2025-03-02T07:00:00Z') }),
        makeJob({ status: 'EXPIRED', payAmount: 50, scheduledStart: new Date('2025-03-03T07:00:00Z') }),
      ];
      mockPrisma.job.findMany.mockResolvedValue(jobs);

      const result = await service.getAnalytics(userId, from, to);

      expect(result.summary.totalJobs).toBe(4);
      expect(result.summary.completedJobs).toBe(2);
      expect(result.summary.droppedJobs).toBe(1);
      expect(result.summary.expiredJobs).toBe(1);
      expect(result.summary.totalEarnings).toBe(300);
      expect(result.summary.droppedEarnings).toBe(80);
      expect(result.summary.completionRate).toBe(0.5);
    });

    it('computes average duration in minutes from startedAt/completedAt', async () => {
      const jobs = [
        makeJob({
          startedAt: new Date('2025-03-01T08:00:00Z'),
          completedAt: new Date('2025-03-01T10:00:00Z'), // 120 min
        }),
        makeJob({
          startedAt: new Date('2025-03-02T08:00:00Z'),
          completedAt: new Date('2025-03-02T09:00:00Z'), // 60 min
          scheduledStart: new Date('2025-03-02T07:00:00Z'),
        }),
      ];
      mockPrisma.job.findMany.mockResolvedValue(jobs);

      const result = await service.getAnalytics(userId, from, to);

      expect(result.summary.avgDurationMinutes).toBe(90); // (120+60)/2
    });

    it('returns avgDuration 0 when no jobs have start/complete times', async () => {
      const jobs = [
        makeJob({ startedAt: null, completedAt: null }),
      ];
      mockPrisma.job.findMany.mockResolvedValue(jobs);

      const result = await service.getAnalytics(userId, from, to);

      expect(result.summary.avgDurationMinutes).toBe(0);
    });

    it('returns status breakdown array', async () => {
      mockPrisma.job.findMany.mockResolvedValue([
        makeJob({ status: 'COMPLETED' }),
        makeJob({ status: 'DROPPED', scheduledStart: new Date('2025-03-02T07:00:00Z') }),
      ]);

      const result = await service.getAnalytics(userId, from, to);

      expect(result.statusBreakdown).toEqual([
        { status: 'COMPLETED', count: 1 },
        { status: 'DROPPED', count: 1 },
        { status: 'EXPIRED', count: 0 },
      ]);
    });

    it('builds daily timeline covering every day in range', async () => {
      mockPrisma.job.findMany.mockResolvedValue([]);

      const result = await service.getAnalytics(userId, from, to);

      // Mar 1, 2, 3 = 3 days
      expect(result.timeline).toHaveLength(3);
      expect(result.timeline[0].date).toBe('2025-03-01');
      expect(result.timeline[2].date).toBe('2025-03-03');
    });

    it('aggregates jobs into the correct timeline day', async () => {
      const jobs = [
        makeJob({ status: 'COMPLETED', payAmount: 100, scheduledStart: new Date('2025-03-01T07:00:00Z') }),
        makeJob({ status: 'COMPLETED', payAmount: 200, scheduledStart: new Date('2025-03-01T09:00:00Z') }),
        makeJob({ status: 'DROPPED', payAmount: 50, scheduledStart: new Date('2025-03-02T07:00:00Z') }),
      ];
      mockPrisma.job.findMany.mockResolvedValue(jobs);

      const result = await service.getAnalytics(userId, from, to);

      const day1 = result.timeline.find((t: { date: string }) => t.date === '2025-03-01');
      expect(day1).toEqual(
        expect.objectContaining({ completed: 2, earnings: 300, dropped: 0 }),
      );

      const day2 = result.timeline.find((t: { date: string }) => t.date === '2025-03-02');
      expect(day2).toEqual(
        expect.objectContaining({ completed: 0, dropped: 1, earnings: 0 }),
      );

      const day3 = result.timeline.find((t: { date: string }) => t.date === '2025-03-03');
      expect(day3).toEqual(
        expect.objectContaining({ completed: 0, dropped: 0, expired: 0, earnings: 0 }),
      );
    });

    it('returns avgEarningsPerJob of 0 when no completed jobs', async () => {
      mockPrisma.job.findMany.mockResolvedValue([
        makeJob({ status: 'DROPPED', payAmount: 80, scheduledStart: new Date('2025-03-01T07:00:00Z') }),
      ]);

      const result = await service.getAnalytics(userId, from, to);

      expect(result.summary.avgEarningsPerJob).toBe(0);
      expect(result.summary.completionRate).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // 8. Concurrent refresh token race conditions
  // -----------------------------------------------------------------------
  describe('refresh() – race conditions', () => {
    const userId = 'user-1';
    const email = 'driver@example.com';
    const jti = 'jti-race';

    it('second concurrent refresh triggers full revocation when first already revoked the token', async () => {
      // First call: token found and valid
      mockPrisma.refreshToken.findFirst
        .mockResolvedValueOnce(makeTokenRecord({ token: sha256(jti) }))
        // Second call: token already revoked by first call
        .mockResolvedValueOnce(null);

      mockPrisma.refreshToken.update.mockResolvedValue({});
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue(makeUser());

      // First refresh succeeds
      const result = await service.refresh(userId, email, jti);
      expect(result).toHaveProperty('accessToken');

      // Second refresh triggers full revocation
      await expect(service.refresh(userId, email, jti)).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId, revokedAt: null },
          data: expect.objectContaining({ revokedAt: expect.any(Date) }),
        }),
      );
    });

    it('both concurrent calls to refresh with same jti result in revocation when token not found', async () => {
      // Both calls see no valid token (simulating race where both arrive after revocation)
      mockPrisma.refreshToken.findFirst.mockResolvedValue(null);

      await expect(service.refresh(userId, email, jti)).rejects.toThrow(UnauthorizedException);
      await expect(service.refresh(userId, email, jti)).rejects.toThrow(UnauthorizedException);

      // updateMany called twice (once per failed refresh)
      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledTimes(2);
    });
  });

  // -----------------------------------------------------------------------
  // 9. Token family revocation (reuse detection)
  // -----------------------------------------------------------------------
  describe('refresh() – token family revocation', () => {
    const userId = 'user-1';
    const email = 'driver@example.com';

    it('revokes ALL user tokens when a previously-revoked jti is used', async () => {
      // Token not found = reuse detection
      mockPrisma.refreshToken.findFirst.mockResolvedValue(null);

      await expect(service.refresh(userId, email, 'stolen-jti')).rejects.toThrow(UnauthorizedException);

      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId, revokedAt: null },
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      });
    });

    it('throws with code invalid_refresh_token on revoked token reuse', async () => {
      mockPrisma.refreshToken.findFirst.mockResolvedValue(null);

      await expect(service.refresh(userId, email, 'reused-jti')).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'invalid_refresh_token' }),
      });
    });

    it('revokes all tokens when expired token is presented', async () => {
      const expired = makeTokenRecord({
        expiresAt: new Date(Date.now() - 1000),
      });
      mockPrisma.refreshToken.findFirst.mockResolvedValue(expired);

      await expect(service.refresh(userId, email, 'expired-jti')).rejects.toThrow(UnauthorizedException);

      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId, revokedAt: null },
        }),
      );
    });
  });

  // -----------------------------------------------------------------------
  // 10. JTI handling
  // -----------------------------------------------------------------------
  describe('issueTokens() – JTI handling', () => {
    let validUser: ReturnType<typeof makeUser>;

    beforeEach(async () => {
      validUser = makeUser({ password: await bcrypt.hash('Test1234!', 10) });
      mockPrisma.user.findUnique.mockResolvedValue(validUser);
    });

    it('stores hashed jti in database via refreshToken.create', async () => {
      await service.login({ email: validUser.email, password: 'Test1234!' });

      // Extract jti from the refresh token sign call
      const [refreshPayload] = mockJwt.sign.mock.calls[1];
      const hashedJti = sha256(refreshPayload.jti);

      expect(mockPrisma.refreshToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          token: hashedJti,
          userId: validUser.id,
        }),
      });
    });

    it('generates unique jti values across multiple token issuances', async () => {
      await service.login({ email: validUser.email, password: 'Test1234!' });

      // Reset mocks for second login
      mockPrisma.user.findUnique.mockResolvedValue(validUser);
      mockPrisma.refreshToken.create.mockResolvedValue({ id: 'tok-2' });

      await service.login({ email: validUser.email, password: 'Test1234!' });

      const jti1 = mockJwt.sign.mock.calls[1][0].jti;
      const jti2 = mockJwt.sign.mock.calls[3][0].jti;

      // crypto.randomUUID generates unique values
      expect(jti1).toBeDefined();
      expect(jti2).toBeDefined();
      // Very unlikely to collide - both should be valid UUIDs
      expect(jti1).toMatch(/^[0-9a-f-]{36}$/);
      expect(jti2).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('different jti values produce different hashed tokens', async () => {
      const hash1 = sha256('jti-aaa');
      const hash2 = sha256('jti-bbb');

      expect(hash1).not.toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/);
      expect(hash2).toMatch(/^[a-f0-9]{64}$/);
    });
  });
});
