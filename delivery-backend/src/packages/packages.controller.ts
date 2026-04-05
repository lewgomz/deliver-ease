import { Controller, Post, Param, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RATE_LIMITS } from '../common/config/constants';
import { PackagesService } from './packages.service';
import { ScanPackageDto } from './dto/scan-package.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('packages')
@ApiBearerAuth()
@Throttle({ default: RATE_LIMITS.PACKAGES })
@Controller('packages')
export class PackagesController {
  constructor(private readonly packagesService: PackagesService) {}

  @Post(':id/scan')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Scan a package by ID' })
  scan(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.packagesService.scan(id, user.id);
  }

  @Post('scan-barcode')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Scan a package by barcode within a stop' })
  scanByBarcode(
    @Body() dto: ScanPackageDto & { stopId: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.packagesService.scanByBarcode(dto.barcode, dto.stopId, user.id);
  }
}
