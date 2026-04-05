export interface JobSummaryDto {
  id: string;
  payAmount: number;
  scheduledStart: string;
  totalStops: number;
  pickupAddress: string;
  estimatedDurationMinutes: number;
}

export type SSEEventType = 'job_available' | 'job_claimed' | 'job_expired';

export interface SSEEvent {
  type: SSEEventType;
  job: JobSummaryDto;
  timestamp: string;
}
