import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UploadedFile,
  UseInterceptors,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { RATE_LIMITS, JOB_CONFIG } from '../common/config/constants';
import { StopsService } from './stops.service';
import { SkipStopDto } from './dto/skip-stop.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = JOB_CONFIG.MAX_UPLOAD_BYTES;

@ApiTags('stops')
@ApiBearerAuth()
@Throttle({ default: RATE_LIMITS.GLOBAL })
@Controller('stops')
export class StopsController {
  constructor(private readonly stopsService: StopsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get stop detail' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.stopsService.findOne(id, user.id);
  }

  @Post(':id/arrive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark arrived at stop' })
  arrive(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.stopsService.arrive(id, user.id);
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete a stop' })
  complete(
    @Param('id') id: string,
    @Query('force') force: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.stopsService.complete(id, user.id, force === 'true');
  }

  @Post(':id/skip')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Skip a stop' })
  skip(
    @Param('id') id: string,
    @Body() dto: SkipStopDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.stopsService.skip(id, user.id, dto);
  }

  @Post(':id/photo')
  @Throttle({ default: RATE_LIMITS.UPLOAD })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Upload delivery photo' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_FILE_SIZE },
      fileFilter: (_req, file, cb) => {
        if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new BadRequestException({ code: 'invalid_file_type', message: 'Only JPEG, PNG, and WebP images are allowed' }), false);
        }
      },
    }),
  )
  uploadPhoto(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!file) throw new BadRequestException({ code: 'no_file', message: 'Photo file is required' });
    return this.stopsService.uploadPhoto(id, user.id, file);
  }

  @Get(':id/packages')
  @ApiOperation({ summary: 'Get packages for a stop' })
  getPackages(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.stopsService.getPackages(id, user.id);
  }
}
