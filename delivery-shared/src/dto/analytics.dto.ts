export interface AnalyticsSummaryDto {
  totalJobs: number;
  completedJobs: number;
  droppedJobs: number;
  expiredJobs: number;
  totalEarnings: number;
  droppedEarnings: number;
  avgEarningsPerJob: number;
  totalStops: number;
  totalPackages: number;
  avgDurationMinutes: number;
  completionRate: number;
}

export interface StatusBreakdownItem {
  status: string;
  count: number;
}

export interface TimelineItem {
  date: string;
  completed: number;
  dropped: number;
  expired: number;
  earnings: number;
}

export interface AnalyticsResponseDto {
  summary: AnalyticsSummaryDto;
  statusBreakdown: StatusBreakdownItem[];
  timeline: TimelineItem[];
}
