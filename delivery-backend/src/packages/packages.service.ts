import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PackagesService {
  constructor(private readonly prisma: PrismaService) {}

  async scan(packageId: string, userId: string) {
    const pkg = await this.prisma.package.findUnique({
      where: { id: packageId },
      include: { job: { select: { assignedToId: true, status: true } } },
    });

    if (!pkg) throw new NotFoundException({ code: 'package_not_found', message: 'Package not found' });
    if (pkg.job.assignedToId !== userId) throw new ForbiddenException({ code: 'forbidden', message: 'You do not own this package' });
    if (pkg.job.status !== 'IN_PROGRESS') throw new ConflictException({ code: 'job_not_active', message: 'Job must be in progress to scan packages' });
    if (pkg.status === 'SCANNED' || pkg.status === 'DELIVERED') {
      throw new ConflictException({ code: 'already_scanned', message: 'Package has already been scanned' });
    }

    return this.prisma.package.update({
      where: { id: packageId },
      data: { status: 'SCANNED', scannedAt: new Date() },
    });
  }

  async scanByBarcode(barcode: string, stopId: string, userId: string) {
    const pkg = await this.prisma.package.findFirst({
      where: { barcode, stopId },
      include: { job: { select: { assignedToId: true, status: true } } },
    });

    if (!pkg) throw new NotFoundException({ code: 'package_not_found', message: `No package with barcode "${barcode}" found for this stop` });
    if (pkg.job.assignedToId !== userId) throw new ForbiddenException();
    if (pkg.status !== 'PENDING') throw new ConflictException({ code: 'already_scanned', message: 'Package has already been scanned' });

    return this.prisma.package.update({
      where: { id: pkg.id },
      data: { status: 'SCANNED', scannedAt: new Date() },
    });
  }
}
