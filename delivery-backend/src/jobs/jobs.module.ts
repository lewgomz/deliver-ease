import { Module } from '@nestjs/common';
import { JobsController } from './jobs.controller';
import { JobsEventsController } from './jobs-events.controller';
import { JobsService } from './jobs.service';

@Module({
  controllers: [JobsController, JobsEventsController],
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}
