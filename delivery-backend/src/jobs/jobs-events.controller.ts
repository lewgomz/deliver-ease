import { Controller, Sse } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Observable, fromEvent, filter, map, merge } from 'rxjs';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';

interface SSEPayload {
  type: string;
  job: {
    id: string;
    assignedToId?: string;
    payAmount: number;
    scheduledStart: string;
    totalStops: number;
    pickupAddress: string;
    estimatedDurationMinutes: number;
  };
  timestamp: string;
}

@ApiTags('jobs')
@ApiBearerAuth()
@Controller('jobs')
export class JobsEventsController {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  @Sse('events')
  @ApiOperation({ summary: 'SSE stream for real-time job events' })
  events(@CurrentUser() user: AuthenticatedUser): Observable<MessageEvent> {
    const available$ = fromEvent<SSEPayload>(this.eventEmitter, 'job.available');
    const claimed$ = fromEvent<SSEPayload>(this.eventEmitter, 'job.claimed');
    const expired$ = fromEvent<SSEPayload>(this.eventEmitter, 'job.expired');

    return merge(available$, claimed$, expired$).pipe(
      filter(
        (payload) =>
          payload.type !== 'job_claimed' || payload.job.assignedToId === user.id,
      ),
      map(
        (payload) =>
          ({
            data: JSON.stringify(payload),
            type: payload.type,
          }) as MessageEvent,
      ),
    );
  }
}
