import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { TasksService } from './tasks.service';
import { PrismaService } from '../prisma/prisma.service';
import { createMockPrisma, createMockEventEmitter, makeJob } from '../../test/factories';

describe('TasksService', () => {
  let service: TasksService;
  let prisma: ReturnType<typeof createMockPrisma>;
  let eventEmitter: ReturnType<typeof createMockEventEmitter>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    eventEmitter = createMockEventEmitter();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
  });

  describe('expireJobs()', () => {
    it('updates AVAILABLE jobs past expiresAt to EXPIRED', async () => {
      const expiredJob = makeJob({
        id: 'exp-1',
        status: 'AVAILABLE',
        expiresAt: new Date(Date.now() - 60_000),
      });

      prisma.job.findMany.mockResolvedValue([expiredJob]);
      prisma.job.updateMany.mockResolvedValue({ count: 1 });

      await service.expireJobs();

      expect(prisma.job.findMany).toHaveBeenCalledWith({
        where: {
          status: 'AVAILABLE',
          expiresAt: { lt: expect.any(Date) },
        },
        select: expect.objectContaining({ id: true, payAmount: true }),
      });

      expect(prisma.job.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['exp-1'] } },
        data: { status: 'EXPIRED' },
      });
    });

    it('emits job.expired event for each expired job', async () => {
      const jobs = [
        makeJob({ id: 'exp-1', payAmount: 50, totalStops: 3, pickupAddress: 'Addr A', estimatedDurationMinutes: 60, scheduledStart: new Date('2026-04-10T08:00:00Z') }),
        makeJob({ id: 'exp-2', payAmount: 75, totalStops: 5, pickupAddress: 'Addr B', estimatedDurationMinutes: 90, scheduledStart: new Date('2026-04-10T09:00:00Z') }),
      ];

      prisma.job.findMany.mockResolvedValue(jobs);
      prisma.job.updateMany.mockResolvedValue({ count: 2 });

      await service.expireJobs();

      expect(eventEmitter.emit).toHaveBeenCalledTimes(2);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        'job.expired',
        expect.objectContaining({
          type: 'job_expired',
          job: expect.objectContaining({ id: 'exp-1', payAmount: 50 }),
          timestamp: expect.any(String),
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        'job.expired',
        expect.objectContaining({
          job: expect.objectContaining({ id: 'exp-2', payAmount: 75 }),
        }),
      );
    });

    it('is a no-op when no jobs need expiring', async () => {
      prisma.job.findMany.mockResolvedValue([]);

      await service.expireJobs();

      expect(prisma.job.updateMany).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('only queries for AVAILABLE status (not IN_PROGRESS or ACCEPTED)', async () => {
      prisma.job.findMany.mockResolvedValue([]);

      await service.expireJobs();

      const where = prisma.job.findMany.mock.calls[0][0].where;
      expect(where.status).toBe('AVAILABLE');
    });
  });
});
