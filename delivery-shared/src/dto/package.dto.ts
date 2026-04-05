import { PackageStatus } from '../enums/package-status.enum';

export interface PackageDto {
  id: string;
  jobId: string;
  stopId: string;
  barcode: string;
  description?: string;
  status: PackageStatus;
  scannedAt?: string;
  createdAt: string;
}

export interface ScanPackageRequestDto {
  barcode: string;
}
