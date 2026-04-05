import { IsEnum, IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export enum JobStatusFilter {
  AVAILABLE = 'AVAILABLE',
  ACCEPTED = 'ACCEPTED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  EXPIRED = 'EXPIRED',
  DROPPED = 'DROPPED',
}

export enum JobSortFieldParam {
  SCHEDULED_START = 'SCHEDULED_START',
  PAY_AMOUNT = 'PAY_AMOUNT',
  DURATION = 'DURATION',
  EXPIRES_AT = 'EXPIRES_AT',
}

export enum SortOrderParam {
  ASC = 'ASC',
  DESC = 'DESC',
}

export class JobListQueryDto {
  @ApiPropertyOptional({ enum: JobStatusFilter })
  @IsOptional()
  @IsEnum(JobStatusFilter)
  status?: JobStatusFilter;

  @ApiPropertyOptional({ enum: JobSortFieldParam, default: JobSortFieldParam.SCHEDULED_START })
  @IsOptional()
  @IsEnum(JobSortFieldParam)
  sortBy?: JobSortFieldParam = JobSortFieldParam.SCHEDULED_START;

  @ApiPropertyOptional({ enum: SortOrderParam, default: SortOrderParam.ASC })
  @IsOptional()
  @IsEnum(SortOrderParam)
  sortOrder?: SortOrderParam = SortOrderParam.ASC;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
