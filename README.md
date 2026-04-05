<p align="center">
  <img src="delivery-mobile/assets/DeliverEase.png" alt="DeliverEase Logo" width="120" />
</p>

<h1 align="center">DeliverEase</h1>

<p align="center">
  A mobile-first delivery management platform for drivers.<br/>
  Browse available jobs, accept routes, scan packages, and complete deliveries — all from your phone.
</p>

<p align="center">
  <em>
    Designed, engineered, and shipped in under 12 hours by <strong>Lewis Gomez</strong>,
    powered by <a href="https://claude.ai/code">Claude Code</a> and a fully agentic development workflow
    spanning research, planning, orchestration, and code review.
    A testament to what one builder and a fleet of AI agents can accomplish.
  </em>
</p>

---

## Screenshots

### Onboarding

<p align="center">
  <img src="docs/screenshots/18-onboarding-welcome.png" alt="Onboarding - Welcome" width="180" />
  <img src="docs/screenshots/19-onboarding-how-it-works.png" alt="Onboarding - How It Works" width="180" />
  <img src="docs/screenshots/20-onboarding-ready.png" alt="Onboarding - Ready" width="180" />
</p>

### Login & Dashboard

<p align="center">
  <img src="docs/screenshots/01-login.png" alt="Login" width="180" />
  <img src="docs/screenshots/02-dashboard.png" alt="Dashboard" width="180" />
</p>

### Browse & Accept Jobs

<p align="center">
  <img src="docs/screenshots/03-find-jobs.png" alt="Find Jobs" width="180" />
  <img src="docs/screenshots/04-job-details.png" alt="Job Details" width="180" />
  <img src="docs/screenshots/05-time-conflict.png" alt="Time Conflict Warning" width="180" />
</p>

### Active Delivery

<p align="center">
  <img src="docs/screenshots/06-my-routes.png" alt="My Routes" width="180" />
  <img src="docs/screenshots/07-route-details.png" alt="Route Details" width="180" />
  <img src="docs/screenshots/17-navigate-map.png" alt="Navigation Map" width="180" />
</p>

### Stop Delivery & Photo Capture

<p align="center">
  <img src="docs/screenshots/08-stop-skip-reason.png" alt="Skip Stop Reason" width="180" />
  <img src="docs/screenshots/09-delivery-photo-capture.png" alt="Delivery Photo Capture" width="180" />
  <img src="docs/screenshots/10-active-delivery-stops.png" alt="Active Delivery Stops" width="180" />
</p>

### Job Completion

<p align="center">
  <img src="docs/screenshots/11-complete-job-confirm.png" alt="Complete Job Confirmation" width="180" />
  <img src="docs/screenshots/12-job-complete-summary.png" alt="Job Complete Summary" width="180" />
  <img src="docs/screenshots/13-completed-jobs-list.png" alt="Completed Jobs List" width="180" />
</p>

### Earnings & Analytics

<p align="center">
  <img src="docs/screenshots/14-job-summary-timeline.png" alt="Job Summary Timeline" width="180" />
  <img src="docs/screenshots/15-earnings-analytics.png" alt="Earnings Analytics" width="180" />
  <img src="docs/screenshots/16-earnings-detailed-metrics.png" alt="Detailed Metrics" width="180" />
</p>

## Features

- **Job Marketplace** — Browse available delivery jobs with pay, distance, and time estimates
- **Time Conflict Detection** — Warns drivers when a job overlaps with an already-accepted route
- **Route Management** — Accept jobs with multi-stop routes and package tracking
- **Navigation** — Built-in map view with turn-by-turn directions to each stop
- **Barcode Scanning** — Confirm each drop-off by scanning package barcodes
- **Photo Capture** — Take proof-of-delivery photos at each stop
- **Skip Stop Flow** — Skip a stop with a categorized reason when delivery isn't possible
- **Earnings & Analytics** — Track earnings, completion rates, and job history over time
- **Real-time Updates** — Server-Sent Events keep job status in sync across devices
- **Onboarding Flow** — Guided walkthrough for new drivers

## Packages

| Package | Description |
|---|---|
| [`delivery-backend`](./delivery-backend) | NestJS REST API — auth, job lifecycle, stop management, photo storage |
| [`delivery-mobile`](./delivery-mobile) | Expo React Native app — the driver-facing mobile client |
| [`delivery-shared`](./delivery-shared) | Shared TypeScript types and DTOs used by both apps |

## Prerequisites

- Node.js 20+
- Docker (for PostgreSQL and Redis)
- Expo CLI (`npm install -g expo-cli`)
- iOS Simulator / Android Emulator, or the Expo Go app on a physical device

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example delivery-backend/.env
# Open delivery-backend/.env and set strong values for:
#   JWT_ACCESS_SECRET and JWT_REFRESH_SECRET
```

Create the mobile env file:

```bash
echo "EXPO_PUBLIC_API_URL=http://localhost:3000" > delivery-mobile/.env
```

### 3. Start infrastructure

```bash
npm run docker:up
```

PostgreSQL 16 starts on `localhost:5432` and Redis 7 on `localhost:6379`.

### 4. Run database migrations and seed data

```bash
cd delivery-backend
npx prisma migrate dev --name init
npx prisma db seed
```

This creates 3 test driver accounts and 10 sample jobs with stops and packages.

**Test credentials** — all share password `Test1234!`:

| Email | Name |
|---|---|
| `driver1@delivery.com` | Driver One |
| `driver2@delivery.com` | Driver Two |
| `driver3@delivery.com` | Driver Three |

### 5. Start the backend

```bash
# From the repo root
npm run backend
```

API runs at `http://localhost:3000`. Swagger docs at `http://localhost:3000/api`.

### 6. Start the mobile app

```bash
# In a separate terminal, from the repo root
npm run mobile
```

Press `i` for iOS Simulator, `a` for Android Emulator, or scan the QR code with Expo Go.

## Workspace Scripts

| Command | Description |
|---|---|
| `npm run backend` | Start NestJS API in watch mode |
| `npm run mobile` | Start Expo dev server |
| `npm run docker:up` | Start PostgreSQL + Redis containers |
| `npm run docker:down` | Stop containers |

## Architecture

```mermaid
graph TB
    subgraph Mobile["delivery-mobile"]
        RN["Expo React Native App"]
        Axios["Axios Client+ Token Interceptor"]
        SecureStore["expo-secure-store"]
    end

    subgraph Backend["delivery-backend"]
        API["NestJS REST API"]
        SSE["SSE Event Stream"]
        Auth["Auth Module"]
        Jobs["Jobs Module"]
        Stops["Stops Module"]
    end

    subgraph Infra["Infrastructure"]
        PG[("PostgreSQL 16")]
        Redis[("Redis 7")]
    end

    subgraph Shared["delivery-shared"]
        Types["TypeScript DTOs, Enums, API Response Shapes"]
    end

    RN --> Axios
    Axios -- REST API calls --> API
    SSE -. real-time events .-> RN
    Axios --- SecureStore

    API --> Auth
    API --> Jobs
    API --> Stops
    Auth --> PG
    Jobs --> PG
    Stops --> PG
    API --> Redis

    Types -. shared types .-> RN
    Types -. shared types .-> API
```

The mobile app communicates exclusively with the backend REST API — it never touches the database directly. All business logic (job locking, overlap detection, package validation) lives in the backend.

## Key Design Decisions

- **Job acceptance race condition** — handled with `SELECT FOR UPDATE SKIP LOCKED` inside a Prisma transaction, ensuring exactly one driver can claim a job even under concurrent requests.
- **Token refresh** — silent refresh with a queued retry pattern: concurrent 401 responses queue their retry, then all fire once the new token arrives.
- **Shared types** — `delivery-shared` is an npm workspace package referenced by both apps via TypeScript path aliases, so API contract changes cause compile errors on both sides immediately.
