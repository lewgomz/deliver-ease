import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { SkipStopDto } from './dto/skip-stop.dto';

@Injectable()
export class StopsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async findOne(stopId: string, userId: string) {
    return this.findOwnedStop(stopId, userId, { requireActiveJob: false });
  }

  async arrive(stopId: string, userId: string) {
    const stop = await this.findOwnedStop(stopId, userId);
    if (stop.status === 'ARRIVED' || stop.status === 'COMPLETED') {
      return stop; // Already arrived or completed -- idempotent
    }
    return this.prisma.deliveryStop.update({
      where: { id: stopId },
      data: { status: 'ARRIVED', arrivedAt: new Date() },
    });
  }

  async complete(stopId: string, userId: string, force = false) {
    const stop = await this.findOwnedStop(stopId, userId);
    if (stop.status === 'COMPLETED') {
      return stop; // Already completed -- idempotent
    }
    // Auto-arrive if still pending
    if (stop.status === 'PENDING') {
      await this.prisma.deliveryStop.update({
        where: { id: stopId },
        data: { status: 'ARRIVED', arrivedAt: new Date() },
      });
    }

    if (force) {
      // Auto-mark all pending packages as delivered
      await this.prisma.package.updateMany({
        where: { stopId, status: 'PENDING' },
        data: { status: 'DELIVERED', scannedAt: new Date() },
      });
    } else {
      const pendingPackages = await this.prisma.package.count({
        where: { stopId, status: 'PENDING' },
      });
      if (pendingPackages > 0) {
        throw new ConflictException({ code: 'packages_not_scanned', message: 'All packages must be scanned before completing the stop' });
      }
    }

    return this.prisma.deliveryStop.update({
      where: { id: stopId },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });
  }

  async skip(stopId: string, userId: string, dto: SkipStopDto) {
    const stop = await this.findOwnedStop(stopId, userId);
    if (stop.status === 'COMPLETED') {
      throw new ConflictException({ code: 'invalid_status', message: 'Cannot skip a completed stop' });
    }
    if (stop.status === 'SKIPPED') {
      return stop; // Already skipped -- idempotent
    }
    return this.prisma.deliveryStop.update({
      where: { id: stopId },
      data: { status: 'SKIPPED', skippedAt: new Date(), skipReason: dto.reason, skipNote: dto.note },
    });
  }

  async uploadPhoto(stopId: string, userId: string, file: Express.Multer.File) {
    await this.findOwnedStop(stopId, userId);
    const filename = `${stopId}-${Date.now()}.jpg`;
    const photoUrl = await this.storage.uploadFile(file.buffer, filename, file.mimetype);

    return this.prisma.deliveryStop.update({
      where: { id: stopId },
      data: { photoUrl },
    });
  }

  async getPackages(stopId: string, userId: string) {
    await this.findOwnedStop(stopId, userId, { requireActiveJob: false });
    return this.prisma.package.findMany({ where: { stopId } });
  }

  private async findOwnedStop(stopId: string, userId: string, opts?: { requiredStatus?: string; requireActiveJob?: boolean }) {
    const stop = await this.prisma.deliveryStop.findUnique({
      where: { id: stopId },
      include: { job: { select: { assignedToId: true, status: true } } },
    });
    if (!stop) throw new NotFoundException({ code: 'stop_not_found', message: 'Stop not found' });
    if (stop.job.assignedToId !== userId) throw new ForbiddenException({ code: 'forbidden', message: 'You do not own this stop' });
    if (opts?.requireActiveJob !== false) {
      if (stop.job.status !== 'IN_PROGRESS') {
        throw new ConflictException({ code: 'job_not_active', message: `Job is ${stop.job.status}, must be IN_PROGRESS to modify stops` });
      }
    }
    if (opts?.requiredStatus && stop.status !== opts.requiredStatus) {
      throw new ConflictException({ code: 'invalid_status', message: `Stop must be in ${opts.requiredStatus} status` });
    }
    return stop;
  }
}
