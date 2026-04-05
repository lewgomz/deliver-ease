# Job Lifecycle

Jobs in DeliverEase follow a strict state machine. Each transition is guarded by ownership and status checks.

## State Machine

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE
    AVAILABLE --> EXPIRED : expiresAt passes (cron, every 1m)
    AVAILABLE --> ACCEPTED : accept (driver)
    ACCEPTED --> IN_PROGRESS : start
    ACCEPTED --> DROPPED : cancel (drop)
    IN_PROGRESS --> COMPLETED : complete (all stops done)
    IN_PROGRESS --> DROPPED : cancel (drop)
    COMPLETED --> [*]
    EXPIRED --> [*]
    DROPPED --> [*]
```

## State Transitions

| From          | To           | Trigger                            | Endpoint                    |
|---------------|--------------|------------------------------------|-----------------------------|
| AVAILABLE     | ACCEPTED     | Driver accepts the job             | `POST /jobs/:id/accept`     |
| AVAILABLE     | EXPIRED      | `expiresAt` passes (cron task)     | Automatic (every minute)    |
| ACCEPTED      | IN_PROGRESS  | Driver starts the route            | `POST /jobs/:id/start`      |
| ACCEPTED      | DROPPED      | Driver cancels before starting     | `POST /jobs/:id/cancel`     |
| IN_PROGRESS   | COMPLETED    | Driver finishes all stops          | `POST /jobs/:id/complete`   |
| IN_PROGRESS   | DROPPED      | Driver cancels mid-route           | `POST /jobs/:id/cancel`     |

### Completion Guard

A job can only transition to COMPLETED when **all delivery stops** have a status of COMPLETED or SKIPPED. If any stop is still PENDING, the server returns a `409 stops_incomplete` error.

## Locking Strategy: Accept Flow

The accept operation uses `SELECT FOR UPDATE SKIP LOCKED` to prevent race conditions when multiple drivers try to accept the same job:

```sql
SELECT * FROM "Job"
WHERE id = $1 AND status = 'AVAILABLE'
FOR UPDATE SKIP LOCKED
```

- **FOR UPDATE**: Acquires a row-level lock on the job row.
- **SKIP LOCKED**: If another transaction already holds the lock, the query returns zero rows instead of blocking. The second driver immediately receives a `409 job_unavailable` error.
- The entire accept flow runs inside a **Prisma interactive transaction** with a 5-second timeout.

This ensures exactly one driver can claim a given job, with no blocking or deadlocks.

## Overlap Detection

When a driver accepts a job, the system checks for scheduling conflicts with their existing ACCEPTED or IN_PROGRESS jobs.

### How Overlap Is Calculated

A conflict exists when the new job's time window intersects with an existing job:

```
existing.scheduledStart < new.scheduledEnd
AND existing.scheduledEnd > new.scheduledStart
```

The overlap duration in minutes:

```
overlapMinutes = (min(newEnd, existingEnd) - max(newStart, existingStart)) / 60000
```

### Severity Levels

| Severity | Condition                          | Behavior                                               |
|----------|------------------------------------|--------------------------------------------------------|
| SOFT     | Overlap < 50% of the job duration  | Rejected with a partial overlap warning                |
| HARD     | Overlap >= 50% of the job duration | Rejected with a significant overlap error              |

Both severity levels **block acceptance**. The distinction is in the error message returned to the client, allowing the UI to display different warnings.

The conflict response includes:

```json
{
  "code": "time_overlap",
  "message": "This job partially overlaps with your existing schedule",
  "conflict": {
    "severity": "SOFT",
    "conflictingJobId": "uuid-of-existing-job",
    "overlapMinutes": 25
  }
}
```

## Automatic Expiration

A NestJS cron task runs **every minute** and expires unclaimed jobs:

1. Query all jobs where `status = 'AVAILABLE'` and `expiresAt < now`.
2. Batch-update their status to `EXPIRED`.
3. Emit a `job.expired` SSE event for each expired job.

## SSE (Server-Sent Events)

The backend streams real-time job events to connected mobile clients via `GET /jobs/events`.

### Event Types

| Event Type      | Emitted When                              | Payload                    |
|-----------------|-------------------------------------------|----------------------------|
| `job_available` | A job is dropped (returns to marketplace) | Job summary                |
| `job_claimed`   | A driver accepts a job                    | Job summary (filtered)     |
| `job_expired`   | A job passes its expiration time          | Job summary                |

### Event Filtering

- `job_available` and `job_expired` events are broadcast to **all connected clients**.
- `job_claimed` events are filtered so that **only the driver who claimed the job** receives them (`assignedToId === currentUserId`).

### SSE Payload Format

```json
{
  "type": "job_claimed",
  "job": {
    "id": "uuid",
    "assignedToId": "driver-uuid",
    "payAmount": 150,
    "scheduledStart": "2026-04-05T09:00:00.000Z",
    "totalStops": 12,
    "pickupAddress": "123 Warehouse Ave",
    "estimatedDurationMinutes": 240
  },
  "timestamp": "2026-04-05T08:55:00.000Z"
}
```

## API Quick Reference

| Method | Endpoint              | Description                     | Auth Required |
|--------|-----------------------|---------------------------------|---------------|
| GET    | /jobs                 | List available jobs (paginated) | Yes           |
| GET    | /jobs/mine            | List my active jobs             | Yes           |
| GET    | /jobs/completed       | List my completed jobs          | Yes           |
| GET    | /jobs/:id             | Job detail with stops           | Yes           |
| POST   | /jobs/:id/accept      | Accept an available job         | Yes           |
| POST   | /jobs/:id/start       | Start an accepted job           | Yes           |
| POST   | /jobs/:id/complete    | Complete a job (all stops done) | Yes           |
| POST   | /jobs/:id/cancel      | Drop an accepted/active job     | Yes           |
| GET    | /jobs/:id/stops       | List stops for a job            | Yes           |
| GET    | /jobs/events          | SSE stream for real-time events | Yes           |
