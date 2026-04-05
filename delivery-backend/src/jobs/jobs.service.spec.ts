import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JobsService } from './jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { JobListQueryDto, JobSortFieldParam, SortOrderParam, JobStatusFilter } from './dto/job-list-query.dto';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeJob(overrides: Record<string, unknown> = {}) {
  return {
    id: 'job-1',
    status: 'AVAILABLE',
    assignedToId: null,
    payAmount: 50,
    scheduledStart: new Date('2026-04-10T08:00:00Z'),
    scheduledEnd: new Date('2026-04-10T10:00:00Z'),
    totalStops: 5,
    pickupAddress: '123 Main St',
    estimatedDurationMinutes: 120,
    acceptedAt: null,
    startedAt: null,
    completedAt: null,
    expiresAt: new Date('2026-04-09T23:59:59Z'),
    ...overrides,
  };
}

function makeStop(overrides: Record<string, unknown> = {}) {
  return {
    id: 'stop-1',
    jobId: 'job-1',
    stopOrder: 1,
    status: 'COMPLETED',
    address: '456 Elm St',
    arrivedAt: null,
    completedAt: null,
    skippedAt: null,
    _count: { packages: 3 },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

function createMockPrisma() {
  const mock = {
    job: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
    deliveryStop: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };

  // By default, $transaction invokes the callback with the mock itself
  mock.$transaction.mockImplementation(async (cb: (tx: typeof mock) => Promise<unknown>) => cb(mock));

  return mock;
}

function createMockEventEmitter() {
  return { emit: jest.fn() };
}

function createMockCacheService() {
  return {
    getOrSet: jest.fn(async (_key: string, _ttl: number, fn: () => Promise<unknown>) => fn()),
    invalidate: jest.fn(),
    ping: jest.fn().mockResolvedValue(true),
  };
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('JobsService', () => {
  let service: JobsService;
  let prisma: ReturnType<typeof createMockPrisma>;
  let eventEmitter: ReturnType<typeof createMockEventEmitter>;
  let cacheService: ReturnType<typeof createMockCacheService>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    eventEmitter = createMockEventEmitter();
    cacheService = createMockCacheService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
        { provide: CacheService, useValue: cacheService },
      ],
    }).compile();

    service = module.get<JobsService>(JobsService);
  });

  // -----------------------------------------------------------------------
  // findAll
  // -----------------------------------------------------------------------

  describe('findAll', () => {
    it('should return only AVAILABLE jobs by default', async () => {
      const jobs = [makeJob()];
      prisma.job.findMany.mockResolvedValue(jobs);
      prisma.job.count.mockResolvedValue(1);

      const result = await service.findAll({} as JobListQueryDto);

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'AVAILABLE' } }),
      );
      expect(result.items).toEqual(jobs);
      expect(result.meta.total).toBe(1);
    });

    it('should filter by provided status', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(0);

      await service.findAll({ status: JobStatusFilter.COMPLETED } as JobListQueryDto);

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'COMPLETED' } }),
      );
    });

    it('should respect pagination parameters', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(50);

      const result = await service.findAll({ page: 3, limit: 10 } as JobListQueryDto);

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 10 }),
      );
      expect(result.meta).toEqual({ total: 50, page: 3, limit: 10, totalPages: 5 });
    });

    it('should apply sort by PAY_AMOUNT descending', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(0);

      await service.findAll({
        sortBy: JobSortFieldParam.PAY_AMOUNT,
        sortOrder: SortOrderParam.DESC,
      } as JobListQueryDto);

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { payAmount: 'desc' } }),
      );
    });

    it('should default to scheduledStart ASC sorting', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(0);

      await service.findAll({} as JobListQueryDto);

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { scheduledStart: 'asc' } }),
      );
    });

    it('should calculate totalPages correctly', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(21);

      const result = await service.findAll({ page: 1, limit: 10 } as JobListQueryDto);

      expect(result.meta.totalPages).toBe(3);
    });
  });

  // -----------------------------------------------------------------------
  // accept (acceptJob)
  // -----------------------------------------------------------------------

  describe('accept', () => {
    it('should set status to ACCEPTED on happy path', async () => {
      const job = makeJob();
      const updatedJob = makeJob({ status: 'ACCEPTED', assignedToId: 'user-1' });

      prisma.$queryRaw.mockResolvedValue([job]);
      prisma.job.findFirst.mockResolvedValue(null); // no overlap
      prisma.job.update.mockResolvedValue(updatedJob);

      const result = await service.accept('job-1', 'user-1');

      expect(result.status).toBe('ACCEPTED');
      expect(prisma.job.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'job-1' },
          data: expect.objectContaining({
            status: 'ACCEPTED',
            assignedToId: 'user-1',
          }),
        }),
      );
    });

    it('should emit job.claimed event on success', async () => {
      const job = makeJob();
      const updatedJob = makeJob({ status: 'ACCEPTED', assignedToId: 'user-1' });

      prisma.$queryRaw.mockResolvedValue([job]);
      prisma.job.findFirst.mockResolvedValue(null);
      prisma.job.update.mockResolvedValue(updatedJob);

      await service.accept('job-1', 'user-1');

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        'job.claimed',
        expect.objectContaining({ type: 'job_claimed' }),
      );
    });

    it('should throw ConflictException when job is already claimed', async () => {
      prisma.$queryRaw.mockResolvedValue([]); // no rows = unavailable

      await expect(service.accept('job-1', 'user-1')).rejects.toThrow(ConflictException);
      await expect(service.accept('job-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'job_unavailable' }),
      });
    });

    it('should call $transaction with timeout', async () => {
      prisma.$queryRaw.mockResolvedValue([makeJob()]);
      prisma.job.findFirst.mockResolvedValue(null);
      prisma.job.update.mockResolvedValue(makeJob({ status: 'ACCEPTED' }));

      await service.accept('job-1', 'user-1');

      expect(prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { timeout: 5000 },
      );
    });

    it('should throw ConflictException with HARD severity on >50% overlap', async () => {
      const job = makeJob({
        scheduledStart: new Date('2026-04-10T08:00:00Z'),
        scheduledEnd: new Date('2026-04-10T10:00:00Z'), // 120 min
      });
      // Overlap: 08:00-10:00 vs 08:00-09:30 => 90 min overlap out of 120 min = 75%
      const existingJob = makeJob({
        id: 'existing-1',
        status: 'ACCEPTED',
        assignedToId: 'user-1',
        scheduledStart: new Date('2026-04-10T08:00:00Z'),
        scheduledEnd: new Date('2026-04-10T09:30:00Z'),
      });

      prisma.$queryRaw.mockResolvedValue([job]);
      prisma.job.findFirst.mockResolvedValue(existingJob);

      await expect(service.accept('job-1', 'user-1')).rejects.toThrow(ConflictException);
      await expect(service.accept('job-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'time_overlap',
          conflict: expect.objectContaining({ severity: 'HARD' }),
        }),
      });
    });

    it('should throw ConflictException with SOFT severity on <50% overlap', async () => {
      const job = makeJob({
        scheduledStart: new Date('2026-04-10T08:00:00Z'),
        scheduledEnd: new Date('2026-04-10T10:00:00Z'), // 120 min
      });
      // Overlap: 09:30-10:00 => 30 min overlap out of 120 min = 25%
      const existingJob = makeJob({
        id: 'existing-1',
        status: 'ACCEPTED',
        assignedToId: 'user-1',
        scheduledStart: new Date('2026-04-10T09:30:00Z'),
        scheduledEnd: new Date('2026-04-10T11:00:00Z'),
      });

      prisma.$queryRaw.mockResolvedValue([job]);
      prisma.job.findFirst.mockResolvedValue(existingJob);

      await expect(service.accept('job-1', 'user-1')).rejects.toThrow(ConflictException);
      await expect(service.accept('job-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'time_overlap',
          conflict: expect.objectContaining({ severity: 'SOFT' }),
        }),
      });
    });
  });

  // -----------------------------------------------------------------------
  // start (startJob)
  // -----------------------------------------------------------------------

  describe('start', () => {
    it('should transition ACCEPTED to IN_PROGRESS', async () => {
      const job = makeJob({ status: 'ACCEPTED', assignedToId: 'user-1' });
      const updatedJob = makeJob({ status: 'IN_PROGRESS', assignedToId: 'user-1' });

      prisma.job.findUnique.mockResolvedValue(job);
      prisma.job.update.mockResolvedValue(updatedJob);

      const result = await service.start('job-1', 'user-1');

      expect(result.status).toBe('IN_PROGRESS');
      expect(prisma.job.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'IN_PROGRESS' }),
        }),
      );
    });

    it('should reject if job is not ACCEPTED', async () => {
      const job = makeJob({ status: 'IN_PROGRESS', assignedToId: 'user-1' });
      prisma.job.findUnique.mockResolvedValue(job);

      await expect(service.start('job-1', 'user-1')).rejects.toThrow(ConflictException);
    });

    it('should reject if user does not own the job', async () => {
      const job = makeJob({ status: 'ACCEPTED', assignedToId: 'other-user' });
      prisma.job.findUnique.mockResolvedValue(job);

      await expect(service.start('job-1', 'user-1')).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException for non-existent job', async () => {
      prisma.job.findUnique.mockResolvedValue(null);

      await expect(service.start('nonexistent', 'user-1')).rejects.toThrow(NotFoundException);
    });
  });

  // -----------------------------------------------------------------------
  // cancel (cancelJob)
  // -----------------------------------------------------------------------

  describe('cancel', () => {
    it('should release an ACCEPTED job back to DROPPED status', async () => {
      const job = makeJob({ status: 'ACCEPTED', assignedToId: 'user-1' });
      const droppedJob = makeJob({ status: 'DROPPED', assignedToId: 'user-1' });

      prisma.job.findUnique.mockResolvedValue(job);
      prisma.job.update.mockResolvedValue(droppedJob);

      const result = await service.cancel('job-1', 'user-1');

      expect(result.status).toBe('DROPPED');
    });

    it('should release an IN_PROGRESS job back to DROPPED status', async () => {
      const job = makeJob({ status: 'IN_PROGRESS', assignedToId: 'user-1' });
      const droppedJob = makeJob({ status: 'DROPPED', assignedToId: 'user-1' });

      prisma.job.findUnique.mockResolvedValue(job);
      prisma.job.update.mockResolvedValue(droppedJob);

      const result = await service.cancel('job-1', 'user-1');

      expect(result.status).toBe('DROPPED');
    });

    it('should emit job.available event on cancel', async () => {
      const job = makeJob({ status: 'ACCEPTED', assignedToId: 'user-1' });
      const droppedJob = makeJob({ status: 'DROPPED', assignedToId: 'user-1' });

      prisma.job.findUnique.mockResolvedValue(job);
      prisma.job.update.mockResolvedValue(droppedJob);

      await service.cancel('job-1', 'user-1');

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        'job.available',
        expect.objectContaining({ type: 'job_available' }),
      );
    });

    it('should reject if user does not own the job', async () => {
      const job = makeJob({ status: 'ACCEPTED', assignedToId: 'other-user' });
      prisma.job.findUnique.mockResolvedValue(job);

      await expect(service.cancel('job-1', 'user-1')).rejects.toThrow(ForbiddenException);
    });

    it('should reject if job status is AVAILABLE', async () => {
      const job = makeJob({ status: 'AVAILABLE', assignedToId: 'user-1' });
      prisma.job.findUnique.mockResolvedValue(job);

      await expect(service.cancel('job-1', 'user-1')).rejects.toThrow(ConflictException);
    });

    it('should reject if job status is COMPLETED', async () => {
      const job = makeJob({ status: 'COMPLETED', assignedToId: 'user-1' });
      prisma.job.findUnique.mockResolvedValue(job);

      await expect(service.cancel('job-1', 'user-1')).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException for non-existent job', async () => {
      prisma.job.findUnique.mockResolvedValue(null);

      await expect(service.cancel('nonexistent', 'user-1')).rejects.toThrow(NotFoundException);
    });
  });

  // -----------------------------------------------------------------------
  // complete (completeJob)
  // -----------------------------------------------------------------------

  describe('complete', () => {
    it('should transition IN_PROGRESS to COMPLETED when all stops done', async () => {
      const job = makeJob({ status: 'IN_PROGRESS', assignedToId: 'user-1' });
      const completedJob = makeJob({ status: 'COMPLETED', assignedToId: 'user-1' });

      prisma.job.findUnique.mockResolvedValue(job);
      prisma.deliveryStop.count.mockResolvedValue(0); // no pending stops
      prisma.job.update.mockResolvedValue(completedJob);

      const result = await service.complete('job-1', 'user-1');

      expect(result.status).toBe('COMPLETED');
      expect(prisma.job.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'COMPLETED' }),
        }),
      );
    });

    it('should reject if there are pending stops', async () => {
      const job = makeJob({ status: 'IN_PROGRESS', assignedToId: 'user-1' });

      prisma.job.findUnique.mockResolvedValue(job);
      prisma.deliveryStop.count.mockResolvedValue(2); // 2 pending stops

      await expect(service.complete('job-1', 'user-1')).rejects.toThrow(ConflictException);
      await expect(service.complete('job-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'stops_incomplete' }),
      });
    });

    it('should reject if job is not IN_PROGRESS', async () => {
      const job = makeJob({ status: 'ACCEPTED', assignedToId: 'user-1' });
      prisma.job.findUnique.mockResolvedValue(job);

      await expect(service.complete('job-1', 'user-1')).rejects.toThrow(ConflictException);
    });

    it('should reject if user does not own the job', async () => {
      const job = makeJob({ status: 'IN_PROGRESS', assignedToId: 'other-user' });
      prisma.job.findUnique.mockResolvedValue(job);

      await expect(service.complete('job-1', 'user-1')).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException for non-existent job', async () => {
      prisma.job.findUnique.mockResolvedValue(null);

      await expect(service.complete('nonexistent', 'user-1')).rejects.toThrow(NotFoundException);
    });
  });

  // -----------------------------------------------------------------------
  // Overlap detection edge cases
  // -----------------------------------------------------------------------

  describe('overlap detection', () => {
    function setupAcceptWithOverlap(
      jobStart: string,
      jobEnd: string,
      existingStart: string,
      existingEnd: string,
    ) {
      const job = makeJob({
        scheduledStart: new Date(jobStart),
        scheduledEnd: new Date(jobEnd),
      });
      const existing = makeJob({
        id: 'existing-1',
        status: 'ACCEPTED',
        assignedToId: 'user-1',
        scheduledStart: new Date(existingStart),
        scheduledEnd: new Date(existingEnd),
      });

      prisma.$queryRaw.mockResolvedValue([job]);
      prisma.job.findFirst.mockResolvedValue(existing);
      prisma.job.update.mockResolvedValue(makeJob({ status: 'ACCEPTED' }));

      return { job, existing };
    }

    it('should allow acceptance when 0% overlap (no conflict found)', async () => {
      const job = makeJob({
        scheduledStart: new Date('2026-04-10T08:00:00Z'),
        scheduledEnd: new Date('2026-04-10T10:00:00Z'),
      });

      prisma.$queryRaw.mockResolvedValue([job]);
      prisma.job.findFirst.mockResolvedValue(null); // Prisma finds no overlapping job
      prisma.job.update.mockResolvedValue(makeJob({ status: 'ACCEPTED', assignedToId: 'user-1' }));

      const result = await service.accept('job-1', 'user-1');

      expect(result.status).toBe('ACCEPTED');
    });

    it('should classify 49% overlap as SOFT conflict', async () => {
      // Job: 08:00-10:00 (120 min)
      // Existing: 09:01:12-11:00 => overlap = 58.8 min => 49% of 120 min
      // 49% of 120 = 58.8 min. Overlap must be < 60 min (50%).
      // overlapStart = 09:01:12, overlapEnd = 10:00 => ~58.8 min => 49%
      setupAcceptWithOverlap(
        '2026-04-10T08:00:00Z',
        '2026-04-10T10:00:00Z',
        '2026-04-10T09:01:12Z', // 58.8 min of overlap out of 120 min = 49%
        '2026-04-10T11:00:00Z',
      );

      await expect(service.accept('job-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({
          conflict: expect.objectContaining({ severity: 'SOFT' }),
        }),
      });
    });

    it('should classify 51% overlap as HARD conflict', async () => {
      // Job: 08:00-10:00 (120 min)
      // 51% of 120 = 61.2 min overlap needed
      // Existing starts at 08:58:48 => overlap from 08:58:48 to 10:00 = 61.2 min => 51%
      setupAcceptWithOverlap(
        '2026-04-10T08:00:00Z',
        '2026-04-10T10:00:00Z',
        '2026-04-10T08:58:48Z', // 61.2 min of overlap out of 120 min = 51%
        '2026-04-10T11:00:00Z',
      );

      await expect(service.accept('job-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({
          conflict: expect.objectContaining({ severity: 'HARD' }),
        }),
      });
    });

    it('should classify 100% overlap as HARD conflict', async () => {
      // Exact same time window
      setupAcceptWithOverlap(
        '2026-04-10T08:00:00Z',
        '2026-04-10T10:00:00Z',
        '2026-04-10T08:00:00Z',
        '2026-04-10T10:00:00Z',
      );

      await expect(service.accept('job-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({
          conflict: expect.objectContaining({ severity: 'HARD', overlapMinutes: 120 }),
        }),
      });
    });

    it('should classify exactly 50% overlap as SOFT (not >50%)', async () => {
      // Job: 08:00-10:00 (120 min), 50% = 60 min
      // Existing starts at 09:00 => overlap from 09:00-10:00 = 60 min = 50%
      // The code: overlapMinutes > jobDuration * 0.5 => 60 > 60 is false => SOFT
      setupAcceptWithOverlap(
        '2026-04-10T08:00:00Z',
        '2026-04-10T10:00:00Z',
        '2026-04-10T09:00:00Z',
        '2026-04-10T11:00:00Z',
      );

      await expect(service.accept('job-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({
          conflict: expect.objectContaining({ severity: 'SOFT' }),
        }),
      });
    });

    it('should include overlapMinutes in conflict details', async () => {
      // Job: 08:00-10:00, existing: 09:00-11:00 => 60 min overlap
      setupAcceptWithOverlap(
        '2026-04-10T08:00:00Z',
        '2026-04-10T10:00:00Z',
        '2026-04-10T09:00:00Z',
        '2026-04-10T11:00:00Z',
      );

      await expect(service.accept('job-1', 'user-1')).rejects.toMatchObject({
        response: expect.objectContaining({
          conflict: expect.objectContaining({
            overlapMinutes: 60,
            conflictingJobId: 'existing-1',
          }),
        }),
      });
    });
  });

  // -----------------------------------------------------------------------
  // findOne
  // -----------------------------------------------------------------------

  describe('findOne', () => {
    it('should return job with enriched stops', async () => {
      const stop = makeStop();
      const job = makeJob({ stops: [stop] });
      prisma.job.findUnique.mockResolvedValue(job);

      const result = await service.findOne('job-1', 'any-user');

      expect(result.stops[0]).toHaveProperty('totalPackages', 3);
      expect(result.stops[0]).not.toHaveProperty('_count');
    });

    it('should throw NotFoundException when job does not exist', async () => {
      prisma.job.findUnique.mockResolvedValue(null);

      await expect(service.findOne('nonexistent', 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when non-owner accesses non-AVAILABLE job', async () => {
      const job = makeJob({ status: 'ACCEPTED', assignedToId: 'other-user', stops: [] });
      prisma.job.findUnique.mockResolvedValue(job);

      await expect(service.findOne('job-1', 'user-1')).rejects.toThrow(ForbiddenException);
    });

    it('should allow any user to view an AVAILABLE job', async () => {
      const job = makeJob({ status: 'AVAILABLE', assignedToId: null, stops: [] });
      prisma.job.findUnique.mockResolvedValue(job);

      const result = await service.findOne('job-1', 'any-user');

      expect(result.id).toBe('job-1');
    });
  });

  // -----------------------------------------------------------------------
  // findMine
  // -----------------------------------------------------------------------

  describe('findMine', () => {
    it('should query for ACCEPTED and IN_PROGRESS jobs for the user', async () => {
      const jobs = [
        makeJob({ status: 'ACCEPTED', assignedToId: 'user-1' }),
        makeJob({ id: 'job-2', status: 'IN_PROGRESS', assignedToId: 'user-1' }),
      ];
      prisma.job.findMany.mockResolvedValue(jobs);

      const result = await service.findMine('user-1');

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            assignedToId: 'user-1',
            status: { in: ['ACCEPTED', 'IN_PROGRESS'] },
          },
        }),
      );
      expect(result).toHaveLength(2);
    });
  });

  // -----------------------------------------------------------------------
  // findCompleted
  // -----------------------------------------------------------------------

  describe('findCompleted', () => {
    it('should return completed jobs with computed durations', async () => {
      const startedAt = new Date('2026-04-10T08:00:00Z');
      const completedAt = new Date('2026-04-10T09:30:00Z'); // 90 min
      const arrivedAt = new Date('2026-04-10T08:10:00Z');
      const stopCompletedAt = new Date('2026-04-10T08:25:00Z'); // 15 min

      const job = makeJob({
        status: 'COMPLETED',
        assignedToId: 'user-1',
        startedAt,
        completedAt,
        stops: [
          makeStop({ arrivedAt, completedAt: stopCompletedAt }),
        ],
      });

      prisma.job.findMany.mockResolvedValue([job]);
      prisma.job.count.mockResolvedValue(1);

      const result = await service.findCompleted('user-1');

      expect(result.items[0].actualDurationMinutes).toBe(90);
      expect(result.items[0].stops[0].durationMinutes).toBe(15);
      expect(result.items[0].stops[0].totalPackages).toBe(3);
    });

    it('should calculate duration from arrivedAt to skippedAt for skipped stops', async () => {
      const arrivedAt = new Date('2026-04-10T08:10:00Z');
      const skippedAt = new Date('2026-04-10T08:20:00Z'); // 10 min

      const job = makeJob({
        status: 'COMPLETED',
        assignedToId: 'user-1',
        startedAt: new Date('2026-04-10T08:00:00Z'),
        completedAt: new Date('2026-04-10T09:00:00Z'),
        stops: [
          makeStop({ arrivedAt, completedAt: null, skippedAt }),
        ],
      });

      prisma.job.findMany.mockResolvedValue([job]);
      prisma.job.count.mockResolvedValue(1);

      const result = await service.findCompleted('user-1');

      expect(result.items[0].stops[0].durationMinutes).toBe(10);
    });

    it('should return null duration when stop has no arrivedAt', async () => {
      const job = makeJob({
        status: 'COMPLETED',
        assignedToId: 'user-1',
        startedAt: new Date('2026-04-10T08:00:00Z'),
        completedAt: new Date('2026-04-10T09:00:00Z'),
        stops: [
          makeStop({ arrivedAt: null, completedAt: null, skippedAt: null }),
        ],
      });

      prisma.job.findMany.mockResolvedValue([job]);
      prisma.job.count.mockResolvedValue(1);

      const result = await service.findCompleted('user-1');

      expect(result.items[0].stops[0].durationMinutes).toBeNull();
    });

    it('should return 0 actualDuration when startedAt is null', async () => {
      const job = makeJob({
        status: 'COMPLETED',
        assignedToId: 'user-1',
        startedAt: null,
        completedAt: new Date('2026-04-10T09:00:00Z'),
        stops: [],
      });

      prisma.job.findMany.mockResolvedValue([job]);
      prisma.job.count.mockResolvedValue(1);

      const result = await service.findCompleted('user-1');

      expect(result.items[0].actualDurationMinutes).toBe(0);
    });

    it('should respect pagination', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(25);

      const result = await service.findCompleted('user-1', 2, 10);

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 10 }),
      );
      expect(result.meta).toEqual({ total: 25, page: 2, limit: 10, totalPages: 3 });
    });
  });

  // -----------------------------------------------------------------------
  // getStops
  // -----------------------------------------------------------------------

  describe('getStops', () => {
    it('should return enriched stops for an owned job', async () => {
      const job = makeJob({ status: 'ACCEPTED', assignedToId: 'user-1' });
      const stops = [makeStop(), makeStop({ id: 'stop-2', stopOrder: 2 })];

      prisma.job.findUnique.mockResolvedValue(job);
      prisma.deliveryStop.findMany.mockResolvedValue(stops);

      const result = await service.getStops('job-1', 'user-1');

      expect(result).toHaveLength(2);
      expect(result[0]).toHaveProperty('totalPackages', 3);
      expect(result[0]).not.toHaveProperty('_count');
    });

    it('should allow viewing stops for AVAILABLE jobs regardless of user', async () => {
      const job = makeJob({ status: 'AVAILABLE', assignedToId: null });
      prisma.job.findUnique.mockResolvedValue(job);
      prisma.deliveryStop.findMany.mockResolvedValue([]);

      const result = await service.getStops('job-1', 'any-user');

      expect(result).toEqual([]);
    });

    it('should throw ForbiddenException when non-owner accesses non-AVAILABLE job stops', async () => {
      const job = makeJob({ status: 'IN_PROGRESS', assignedToId: 'other-user' });
      prisma.job.findUnique.mockResolvedValue(job);

      await expect(service.getStops('job-1', 'user-1')).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException for non-existent job', async () => {
      prisma.job.findUnique.mockResolvedValue(null);

      await expect(service.getStops('nonexistent', 'user-1')).rejects.toThrow(NotFoundException);
    });
  });
});
