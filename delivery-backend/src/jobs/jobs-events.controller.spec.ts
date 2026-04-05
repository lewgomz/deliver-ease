import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { firstValueFrom, timeout, EMPTY, catchError } from 'rxjs';
import { JobsEventsController } from './jobs-events.controller';

describe('JobsEventsController', () => {
  let controller: JobsEventsController;
  let eventEmitter: EventEmitter2;

  beforeEach(async () => {
    eventEmitter = new EventEmitter2();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [JobsEventsController],
      providers: [{ provide: EventEmitter2, useValue: eventEmitter }],
    }).compile();

    controller = module.get<JobsEventsController>(JobsEventsController);
  });

  const mockUser = { id: 'user-1', email: 'driver@example.com' };

  it('returns an Observable', () => {
    const observable = controller.events(mockUser as never);
    expect(observable).toBeDefined();
    expect(typeof observable.subscribe).toBe('function');
  });

  it('emits job.available events to all users', async () => {
    const observable = controller.events(mockUser as never);
    const payload = {
      type: 'job_available',
      job: { id: 'job-1', payAmount: 50, scheduledStart: '2026-04-10', totalStops: 5, pickupAddress: '123 Main', estimatedDurationMinutes: 120 },
      timestamp: new Date().toISOString(),
    };

    const promise = firstValueFrom(observable.pipe(timeout(1000)));
    eventEmitter.emit('job.available', payload);

    const event = await promise;
    expect(event.type).toBe('job_available');
    expect(JSON.parse(event.data)).toMatchObject({ type: 'job_available', job: { id: 'job-1' } });
  });

  it('filters job.claimed events to only the assigned user', async () => {
    const observable = controller.events(mockUser as never);
    const otherUserPayload = {
      type: 'job_claimed',
      job: { id: 'job-1', assignedToId: 'other-user', payAmount: 50, scheduledStart: '2026-04-10', totalStops: 5, pickupAddress: '123 Main', estimatedDurationMinutes: 120 },
      timestamp: new Date().toISOString(),
    };

    const ownPayload = {
      type: 'job_claimed',
      job: { id: 'job-2', assignedToId: 'user-1', payAmount: 75, scheduledStart: '2026-04-10', totalStops: 3, pickupAddress: '456 Elm', estimatedDurationMinutes: 90 },
      timestamp: new Date().toISOString(),
    };

    const promise = firstValueFrom(observable.pipe(timeout(1000)));

    // Emit other user's claim (should be filtered out)
    eventEmitter.emit('job.claimed', otherUserPayload);
    // Emit own claim (should pass through)
    eventEmitter.emit('job.claimed', ownPayload);

    const event = await promise;
    expect(JSON.parse(event.data).job.id).toBe('job-2');
  });

  it('emits job.expired events to all users', async () => {
    const observable = controller.events(mockUser as never);
    const payload = {
      type: 'job_expired',
      job: { id: 'job-1', payAmount: 50, scheduledStart: '2026-04-10', totalStops: 5, pickupAddress: '123 Main', estimatedDurationMinutes: 120 },
      timestamp: new Date().toISOString(),
    };

    const promise = firstValueFrom(observable.pipe(timeout(1000)));
    eventEmitter.emit('job.expired', payload);

    const event = await promise;
    expect(event.type).toBe('job_expired');
  });
});
