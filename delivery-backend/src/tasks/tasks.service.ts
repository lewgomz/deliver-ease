import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @Cron('* * * * *')
  async expireJobs(): Promise<void> {
    const expiring = await this.prisma.job.findMany({
      where: {
        status: 'AVAILABLE',
        expiresAt: { lt: new Date() },
      },
      select: { id: true, payAmount: true, scheduledStart: true, totalStops: true, pickupAddress: true, estimatedDurationMinutes: true },
    });

    if (expiring.length === 0) return;

    await this.prisma.job.updateMany({
      where: {
        id: { in: expiring.map((j) => j.id) },
      },
      data: { status: 'EXPIRED' },
    });

    for (const job of expiring) {
      this.eventEmitter.emit('job.expired', {
        type: 'job_expired',
        job: {
          id: job.id,
          payAmount: job.payAmount,
          scheduledStart: job.scheduledStart.toISOString(),
          totalStops: job.totalStops,
          pickupAddress: job.pickupAddress,
          estimatedDurationMinutes: job.estimatedDurationMinutes,
        },
        timestamp: new Date().toISOString(),
      });
    }

    this.logger.log(`Expired ${expiring.length} job(s)`);
  }
}
