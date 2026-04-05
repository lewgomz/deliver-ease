# delivery-backend

NestJS REST API for the Delivery platform. Handles authentication, job lifecycle, stop management, package scanning, and photo uploads.

## Stack

| Component | Choice |
|---|---|
| Framework | NestJS |
| Language | TypeScript |
| ORM | Prisma |
| Database | PostgreSQL 16 |
| Cache / Pub-Sub | Redis (ioredis) |
| Auth | JWT access tokens (15m) + refresh tokens (30d) with rotation |
| File uploads | Multer (5 MB limit, images only) |
| Storage | Local disk (dev) or Supabase Storage (prod) |
| Validation | class-validator + class-transformer |
| Rate limiting | @nestjs/throttler |
| Job expiry | @nestjs/schedule (1-minute cron) |
| Real-time | Server-Sent Events + Redis pub/sub |

## Setup

From the repo root, infrastructure and dependencies are managed together — see the [root README](../README.md). If running this package standalone:

```bash
npm install
cp ../.env.example .env   # then edit .env
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

## Environment Variables

| Variable | Description | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://delivery:delivery@localhost:5432/delivery` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `JWT_ACCESS_SECRET` | Secret for access tokens (min 256-bit) | — |
| `JWT_ACCESS_EXPIRY` | Access token lifetime | `15m` |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens (different from access) | — |
| `JWT_REFRESH_EXPIRY` | Refresh token lifetime | `30d` |
| `STORAGE_PROVIDER` | `local` or `supabase` | `local` |
| `STORAGE_LOCAL_PATH` | Path for local file storage | `./uploads` |
| `SUPABASE_URL` | Supabase project URL (prod only) | — |
| `SUPABASE_SERVICE_KEY` | Supabase service role key (prod only) | — |
| `SUPABASE_BUCKET` | Supabase storage bucket name | `delivery-photos` |
| `PORT` | HTTP port | `3000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `CORS_ORIGIN` | Allowed CORS origin | `*` |

## API Endpoints

### Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Email + password → access + refresh tokens |
| `POST` | `/auth/refresh` | Refresh token | Rotate refresh token, issue new pair |
| `POST` | `/auth/logout` | Bearer | Revoke refresh token |
| `GET` | `/auth/me` | Bearer | Current user profile |
| `GET` | `/auth/me/stats` | Bearer | Delivery stats (count, earnings) |

### Jobs

| Method | Path | Description |
|---|---|---|
| `GET` | `/jobs` | Available jobs (`?page=1&limit=20`) |
| `GET` | `/jobs/mine` | Jobs accepted by the authenticated driver |
| `GET` | `/jobs/:id` | Full job detail with stops |
| `POST` | `/jobs/:id/accept` | Accept a job (atomic with row-level lock) |
| `POST` | `/jobs/:id/start` | Start an accepted job |
| `POST` | `/jobs/:id/cancel` | Drop an accepted job |
| `POST` | `/jobs/:id/complete` | Complete a job (all stops must be done/skipped) |
| `GET` | `/jobs/:id/stops` | Ordered stops for a job |

### Stops

| Method | Path | Description |
|---|---|---|
| `GET` | `/stops/:id` | Stop detail |
| `POST` | `/stops/:id/arrive` | Mark arrived at stop |
| `POST` | `/stops/:id/complete` | Complete stop (all packages must be scanned) |
| `POST` | `/stops/:id/skip` | Skip stop with a required reason |
| `POST` | `/stops/:id/photo` | Upload delivery photo (`multipart/form-data`, max 5 MB) |
| `GET` | `/stops/:id/packages` | List packages for a stop |

### Packages

| Method | Path | Description |
|---|---|---|
| `POST` | `/packages/:id/scan` | Mark package scanned by ID |
| `POST` | `/packages/scan-barcode` | Scan by barcode + stopId |

### Other

| Method | Path | Description |
|---|---|---|
| `GET` | `/events/jobs` | SSE stream for real-time job updates |
| `GET` | `/health` | Health check (DB + Redis) |

All endpoints except `/auth/login` and `/health` require `Authorization: Bearer <accessToken>`.

Full interactive docs at `http://localhost:3000/api` (Swagger UI).

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start in watch mode |
| `npm run build` | Compile TypeScript |
| `npm run start:prod` | Run compiled output |
| `npm test` | Run unit tests |
| `npm run test:cov` | Run tests with coverage report |
| `npm run test:e2e` | Run end-to-end tests |
| `npx prisma studio` | Open Prisma visual DB browser |
| `npx prisma migrate dev` | Run pending migrations |
| `npx prisma db seed` | Seed test data |

## Data Model

```mermaid
erDiagram
    User ||--o{ Job : has
    User ||--o{ RefreshToken : has
    Job ||--o{ DeliveryStop : contains
    DeliveryStop ||--o{ Package : contains
```

- A **Job** has many **DeliveryStops**, ordered by `stopOrder`.
- Each **DeliveryStop** has many **Packages** identified by barcode.
- A **RefreshToken** is SHA-256 hashed before storage; reuse of a revoked token triggers revocation of all tokens for that user.

## Job Acceptance

Job acceptance uses `SELECT FOR UPDATE SKIP LOCKED` inside a Prisma `$transaction` to guarantee exactly one driver claims a job under concurrent requests:

1. Lock the job row — `SKIP LOCKED` returns nothing if another transaction holds it
2. Check for time overlap with the driver's existing accepted/in-progress jobs
3. Update status to `ACCEPTED`

A 409 with `code: "job_unavailable"` is returned if the lock fails; `code: "time_overlap"` for a scheduling conflict.

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /auth/login` | 5 requests / 60s per IP |
| `POST /auth/refresh` | 10 requests / 60s per IP |
| All other endpoints | 100 requests / 60s per IP |
