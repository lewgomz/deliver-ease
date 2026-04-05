export type ConflictSeverity = 'HARD' | 'SOFT';

export interface ConflictInfoDto {
  severity: ConflictSeverity;
  conflictingJobId: string;
  overlapMinutes: number;
  message: string;
}
