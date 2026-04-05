import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ScanPackageDto {
  @ApiProperty({ example: 'PKG-1-2-1' })
  @IsString()
  @IsNotEmpty()
  barcode: string;
}
