import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { JOB_CONFIG } from '../common/config/constants';
import { JobListQueryDto, JobSortFieldParam, SortOrderParam } from './dto/job-list-query.dto';

const SORT_FIELD_MAP: Record<JobSortFieldParam, string> = {
  [JobSortFieldParam.SCHEDULED_START]: 'scheduledStart',
  [JobSortFieldParam.PAY_AMOUNT]: 'payAmount',
  [JobSortFieldParam.DURATION]: 'estimatedDurationMinutes',
  [JobSortFieldParam.EXPIRES_AT]: 'expiresAt',
};

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  private static readonly AVAILABLE_JOBS_CACHE_PREFIX = 'jobs:available:';
  private static readonly AVAILABLE_JOBS_TTL_MS = 10_000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly cache: CacheService,
  ) {}

  async findAll(query: JobListQueryDto) {
    const {
      status,
      sortBy = JobSortFieldParam.SCHEDULED_START,
      sortOrder = SortOrderParam.ASC,
      page = 1,
      limit = 20,
    } = query;
    const skip = (page - 1) * limit;
    const where = status ? { status } : { status: 'AVAILABLE' as const };
    const orderByField = SORT_FIELD_MAP[sortBy];
    const orderByDir = sortOrder.toLowerCase() as 'asc' | 'desc';

    const isAvailableQuery = !status || status === 'AVAILABLE';
    const cacheKey = `${JobsService.AVAILABLE_JOBS_CACHE_PREFIX}${sortBy}:${sortOrder}:${page}:${limit}`;

    const fetchFromDb = async () => {
      const [items, total] = await Promise.all([
        this.prisma.job.findMany({
          where,
          skip,
          take: limit,
          orderBy: { [orderByField]: orderByDir },
        }),
        this.prisma.job.count({ where }),
      ]);

      return {
        items,
        meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      };
    };

    if (isAvailableQuery) {
      return this.cache.getOrSet(
        cacheKey,
        JobsService.AVAILABLE_JOBS_TTL_MS,
        fetchFromDb,
      );
    }

    return fetchFromDb();
  }

  async findCompleted(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const where = { assignedToId: userId, status: 'COMPLETED' as const };

    const [jobs, total] = await Promise.all([
      this.prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { completedAt: 'desc' },
        include: {
          stops: {
            orderBy: { stopOrder: 'asc' },
            include: { _count: { select: { packages: true } } },
          },
        },
      }),
      this.prisma.job.count({ where }),
    ]);

    const items = jobs.map((job) => {
      const actualDuration =
        job.startedAt && job.completedAt
          ? Math.round((job.completedAt.getTime() - job.startedAt.getTime()) / 60_000)
          : 0;

      return {
        ...job,
        actualDurationMinutes: actualDuration,
        stops: job.stops.map(({ _count, ...stop }) => {
          let durationMinutes: number | null = null;
          if (stop.arrivedAt && stop.completedAt) {
            durationMinutes = Math.round((stop.completedAt.getTime() - stop.arrivedAt.getTime()) / 60_000);
          } else if (stop.arrivedAt && stop.skippedAt) {
            durationMinutes = Math.round((stop.skippedAt.getTime() - stop.arrivedAt.getTime()) / 60_000);
          }
          return { ...stop, totalPackages: _count.packages, durationMinutes };
        }),
      };
    });

    return {
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findMine(userId: string) {
    return this.prisma.job.findMany({
      where: {
        assignedToId: userId,
        status: { in: ['ACCEPTED', 'IN_PROGRESS'] },
      },
      orderBy: { scheduledStart: 'asc' },
    });
  }

  async findOne(id: string, userId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: {
        stops: {
          orderBy: { stopOrder: 'asc' },
          include: { _count: { select: { packages: true } } },
        },
      },
    });

    if (!job) throw new NotFoundException({ code: 'job_not_found', message: 'Job not found' });
    if (job.status !== 'AVAILABLE' && job.assignedToId !== userId) {
      throw new ForbiddenException({ code: 'forbidden', message: 'You do not have access to this job' });
    }

    return {
      ...job,
      stops: job.stops.map(({ _count, ...stop }) => ({
        ...stop,
        totalPackages: _count.packages,
      })),
    };
  }

  async accept(jobId: string, userId: string) {
    this.logger.log(`accept: jobId=${jobId} userId=${userId}`);

    return this.prisma.$transaction(
      async (tx) => {
        const jobs = await tx.$queryRaw<{ id: string; scheduledStart: Date; scheduledEnd: Date; status: string }[]>`
          SELECT * FROM "Job"
          WHERE id = ${jobId} AND status = 'AVAILABLE'
          FOR UPDATE SKIP LOCKED
        `;

        if (jobs.length === 0) {
          this.logger.warn(`accept failed: jobId=${jobId} — job unavailable or already claimed`);
          throw new ConflictException({ code: 'job_unavailable', message: 'This job is no longer available' });
        }

        const job = jobs[0];

        const overlap = await tx.job.findFirst({
          where: {
            assignedToId: userId,
            status: { in: ['ACCEPTED', 'IN_PROGRESS'] },
            scheduledStart: { lt: job.scheduledEnd },
            scheduledEnd: { gt: job.scheduledStart },
          },
        });

        if (overlap) {
          const overlapStart = Math.max(job.scheduledStart.getTime(), overlap.scheduledStart.getTime());
          const overlapEnd = Math.min(job.scheduledEnd.getTime(), overlap.scheduledEnd.getTime());
          const overlapMinutes = Math.round((overlapEnd - overlapStart) / 60_000);
          const jobDuration = Math.round((job.scheduledEnd.getTime() - job.scheduledStart.getTime()) / 60_000);
          const severity = overlapMinutes > jobDuration * JOB_CONFIG.OVERLAP_SEVERITY_THRESHOLD ? 'HARD' : 'SOFT';

          this.logger.warn(`accept failed: jobId=${jobId} — ${severity} time overlap (${overlapMinutes}m) with jobId=${overlap.id}`);
          throw new ConflictException({
            code: 'time_overlap',
            message: severity === 'HARD'
              ? 'This job significantly overlaps with your existing schedule'
              : 'This job partially overlaps with your existing schedule',
            conflict: {
              severity,
              conflictingJobId: overlap.id,
              overlapMinutes,
            },
          });
        }

        const result = await tx.job.update({
          where: { id: jobId },
          data: { status: 'ACCEPTED', assignedToId: userId, acceptedAt: new Date() },
        });

        this.logger.log(`accept success: jobId=${jobId} → ACCEPTED`);
        this.eventEmitter.emit('job.claimed', {
          type: 'job_claimed',
          job: this.toJobSummary(result),
          timestamp: new Date().toISOString(),
        });
        return result;
      },
      { timeout: JOB_CONFIG.TRANSACTION_TIMEOUT_MS },
    );
  }

  async start(jobId: string, userId: string) {
    this.logger.log(`start: jobId=${jobId} userId=${userId}`);
    const job = await this.findOwnedJob(jobId, userId, 'ACCEPTED');
    const result = await this.prisma.job.update({
      where: { id: jobId },
      data: { status: 'IN_PROGRESS', startedAt: new Date() },
    });
    this.logger.log(`start success: jobId=${jobId} → IN_PROGRESS`);
    return result;
  }

  async cancel(jobId: string, userId: string) {
    this.logger.log(`cancel: jobId=${jobId} userId=${userId}`);
    await this.findOwnedJobForCancel(jobId, userId);
    const result = await this.prisma.job.update({
      where: { id: jobId },
      data: { status: 'DROPPED' },
    });
    this.logger.log(`cancel success: jobId=${jobId} → DROPPED`);
    this.eventEmitter.emit('job.available', {
      type: 'job_available',
      job: this.toJobSummary(result),
      timestamp: new Date().toISOString(),
    });
    return result;
  }

  async complete(jobId: string, userId: string) {
    this.logger.log(`complete: jobId=${jobId} userId=${userId}`);
    const job = await this.findOwnedJob(jobId, userId, 'IN_PROGRESS');

    const pendingStops = await this.prisma.deliveryStop.count({
      where: { jobId, status: 'PENDING' },
    });

    if (pendingStops > 0) {
      this.logger.warn(`complete failed: jobId=${jobId} — ${pendingStops} pending stop(s)`);
      throw new ConflictException({ code: 'stops_incomplete', message: 'All stops must be completed or skipped before completing the job' });
    }

    const result = await this.prisma.job.update({
      where: { id: jobId },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });
    this.logger.log(`complete success: jobId=${jobId} → COMPLETED`);
    return result;
  }

  async getStops(jobId: string, userId: string) {
    await this.findOwnedOrAvailableJob(jobId, userId);
    const stops = await this.prisma.deliveryStop.findMany({
      where: { jobId },
      orderBy: { stopOrder: 'asc' },
      include: { _count: { select: { packages: true } } },
    });
    return stops.map(({ _count, ...stop }) => ({
      ...stop,
      totalPackages: _count.packages,
    }));
  }

  private async findOwnedJob(jobId: string, userId: string, expectedStatus: string) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) throw new NotFoundException({ code: 'job_not_found', message: 'Job not found' });
    if (job.assignedToId !== userId) throw new ForbiddenException({ code: 'forbidden', message: 'You do not own this job' });
    if (job.status !== expectedStatus) {
      this.logger.warn(`status check failed: jobId=${jobId} is ${job.status}, expected ${expectedStatus}`);
      throw new ConflictException({
        code: 'invalid_status',
        message: `Job is currently ${job.status}, must be ${expectedStatus} to perform this action`,
      });
    }
    return job;
  }

  private async findOwnedJobForCancel(jobId: string, userId: string) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) throw new NotFoundException({ code: 'job_not_found', message: 'Job not found' });
    if (job.assignedToId !== userId) throw new ForbiddenException({ code: 'forbidden', message: 'You do not own this job' });
    if (job.status !== 'ACCEPTED' && job.status !== 'IN_PROGRESS') {
      this.logger.warn(`cancel check failed: jobId=${jobId} is ${job.status}, expected ACCEPTED or IN_PROGRESS`);
      throw new ConflictException({
        code: 'invalid_status',
        message: `Cannot drop a job in ${job.status} status. Only ACCEPTED or IN_PROGRESS jobs can be dropped.`,
      });
    }
    return job;
  }

  private async findOwnedOrAvailableJob(jobId: string, userId: string) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) throw new NotFoundException({ code: 'job_not_found', message: 'Job not found' });
    if (job.status !== 'AVAILABLE' && job.assignedToId !== userId) {
      throw new ForbiddenException({ code: 'forbidden', message: 'Access denied' });
    }
    return job;
  }

  @OnEvent('job.claimed')
  @OnEvent('job.expired')
  @OnEvent('job.available')
  async handleJobCacheInvalidation(): Promise<void> {
    await this.cache.invalidate(`${JobsService.AVAILABLE_JOBS_CACHE_PREFIX}*`);
    this.logger.debug('Available jobs cache invalidated');
  }

  private toJobSummary(job: { id: string; assignedToId?: string | null; payAmount: number; scheduledStart: Date; totalStops: number; pickupAddress: string; estimatedDurationMinutes: number }) {
    return {
      id: job.id,
      assignedToId: job.assignedToId ?? undefined,
      payAmount: job.payAmount,
      scheduledStart: job.scheduledStart.toISOString(),
      totalStops: job.totalStops,
      pickupAddress: job.pickupAddress,
      estimatedDurationMinutes: job.estimatedDurationMinutes,
    };
  }
}
