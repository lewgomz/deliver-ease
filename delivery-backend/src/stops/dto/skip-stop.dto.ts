import { IsEnum, IsOptional, IsString, MinLength, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum SkipReasonParam {
  CUSTOMER_UNAVAILABLE = 'CUSTOMER_UNAVAILABLE',
  ACCESS_ISSUE = 'ACCESS_ISSUE',
  SAFETY_CONCERN = 'SAFETY_CONCERN',
  WRONG_ADDRESS = 'WRONG_ADDRESS',
  BUSINESS_CLOSED = 'BUSINESS_CLOSED',
  OTHER = 'OTHER',
}

export class SkipStopDto {
  @ApiProperty({ enum: SkipReasonParam, example: 'CUSTOMER_UNAVAILABLE' })
  @IsEnum(SkipReasonParam)
  reason: SkipReasonParam;

  @ApiPropertyOptional({ example: 'Rang doorbell 3 times, no answer' })
  @ValidateIf((o) => o.reason === SkipReasonParam.OTHER)
  @IsString()
  @MinLength(3)
  @IsOptional()
  note?: string;
}
