import { JobStatus } from '../enums/job-status.enum';
import { JobSortField, SortOrder } from '../enums/job-sort.enum';
import { StopDto } from './stop.dto';

export interface JobDto {
  id: string;
  status: JobStatus;
  assignedToId?: string;
  acceptedAt?: string;
  startedAt?: string;
  completedAt?: string;
  expiresAt: string;
  scheduledStart: string;
  scheduledEnd: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  totalStops: number;
  totalPackages: number;
  estimatedDurationMinutes: number;
  payAmount: number;
  createdAt: string;
}

export interface JobDetailDto extends JobDto {
  stops: StopDto[];
}

export interface StopTimingDto extends StopDto {
  durationMinutes: number | null;
}

export interface CompletedJobDto extends JobDto {
  stops: StopTimingDto[];
  actualDurationMinutes: number;
}

export interface JobListQueryDto {
  status?: JobStatus;
  sortBy?: JobSortField;
  sortOrder?: SortOrder;
  page?: number;
  limit?: number;
}
