import { SkipReason } from '../enums/skip-reason.enum';
import { StopStatus } from '../enums/stop-status.enum';
import { PackageDto } from './package.dto';

export interface StopDto {
  id: string;
  jobId: string;
  stopOrder: number;
  status: StopStatus;
  recipientName: string;
  address: string;
  lat: number;
  lng: number;
  arrivedAt?: string;
  completedAt?: string;
  skippedAt?: string;
  skipReason?: SkipReason;
  skipNote?: string;
  photoUrl?: string;
  notes?: string;
  totalPackages?: number;
  createdAt: string;
}

export interface StopDetailDto extends StopDto {
  packages: PackageDto[];
}

export interface SkipStopRequestDto {
  reason: SkipReason;
  note?: string;
}
