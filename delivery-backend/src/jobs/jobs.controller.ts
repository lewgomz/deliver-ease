import { Controller, Get, Post, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RATE_LIMITS } from '../common/config/constants';
import { JobsService } from './jobs.service';
import { JobListQueryDto } from './dto/job-list-query.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('jobs')
@ApiBearerAuth()
@Throttle({ default: RATE_LIMITS.GLOBAL })
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get()
  @ApiOperation({ summary: 'List available jobs' })
  findAll(@Query() query: JobListQueryDto) {
    return this.jobsService.findAll(query);
  }

  @Get('mine')
  @ApiOperation({ summary: 'Get my accepted/in-progress jobs' })
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.findMine(user.id);
  }

  @Get('completed')
  @ApiOperation({ summary: 'Get my completed jobs with stop timing' })
  findCompleted(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.jobsService.findCompleted(
      user!.id,
      page ? parseInt(page, 10) : 1,
      Math.min(limit ? parseInt(limit, 10) : 20, 100),
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get job detail with stops and packages' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.findOne(id, user.id);
  }

  @Post(':id/accept')
  @Throttle({ default: RATE_LIMITS.ACCEPT })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept a job' })
  accept(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.accept(id, user.id);
  }

  @Post(':id/start')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Start a job' })
  start(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.start(id, user.id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel/drop a job' })
  cancel(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.cancel(id, user.id);
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete a job' })
  complete(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.complete(id, user.id);
  }

  @Get(':id/stops')
  @ApiOperation({ summary: 'Get ordered stops for a job' })
  getStops(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.getStops(id, user.id);
  }
}
