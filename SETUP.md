# DeliverEase - Setup Guide

## Prerequisites

| Tool       | Version | Install                                      |
|------------|---------|----------------------------------------------|
| Node.js    | 20+     | https://nodejs.org or `nvm install 20`       |
| Docker     | 24+     | https://docs.docker.com/get-docker/          |
| Expo CLI   | latest  | Installed automatically via `npx expo`       |
| Git        | 2.30+   | https://git-scm.com                          |

Verify your environment:

```bash
node -v   # v20.x.x
docker -v # Docker version 24.x.x
```

## 1. Clone and Install

```bash
git clone <repo-url> delivery
cd delivery
npm install
```

This is an npm workspaces monorepo with three packages:

- `delivery-shared` - Shared types and utilities
- `delivery-backend` - NestJS REST API
- `delivery-mobile` - React Native (Expo) app

## 2. Start Infrastructure

```bash
npm run docker:up
```

This starts **PostgreSQL 16** (port 5432) and **Redis 7** (port 6379) via Docker Compose.

Verify containers are healthy:

```bash
docker ps
# delivery-postgres   healthy
# delivery-redis      healthy
```

## 3. Configure Environment

```bash
cp delivery-backend/.env.example delivery-backend/.env
```

If there is no `.env.example`, create `delivery-backend/.env` with:

```env
DATABASE_URL=postgresql://delivery:delivery@localhost:5432/delivery
REDIS_URL=redis://localhost:6379
JWT_ACCESS_SECRET=dev-access-secret-change-in-production-min-256-bits
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_SECRET=dev-refresh-secret-change-in-production-min-256-bits
JWT_REFRESH_EXPIRY=30d
STORAGE_PROVIDER=local
STORAGE_LOCAL_PATH=./uploads
PORT=3000
NODE_ENV=development
CORS_ORIGIN=*
```

## 4. Build Shared Package

```bash
npm run shared:build
```

## 5. Database Migration and Seed

```bash
cd delivery-backend
npx prisma migrate dev
npm run seed
```

`prisma migrate dev` creates all tables. `npm run seed` populates test users and sample jobs.

You can also seed selectively:

```bash
npm run seed:users   # users only
npm run seed:jobs    # jobs only
```

## 6. Run the Backend

From the **repository root**:

```bash
npm run backend
```

This starts NestJS in debug/watch mode on **http://localhost:3000**.

Swagger docs are available at **http://localhost:3000/api** (if enabled).

## 7. Run the Mobile App

In a separate terminal, from the **repository root**:

```bash
npm run mobile
```

This starts Expo with `--tunnel` mode (works across networks). For LAN-only:

```bash
npm run mobile:lan
```

Scan the QR code with Expo Go on your device, or press `i` for iOS simulator / `a` for Android emulator.

### Mobile API URL

The mobile app reads `EXPO_PUBLIC_API_URL` from the environment. When using tunnel mode, Expo handles routing automatically. For LAN mode, set it to your machine's local IP:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.x:3000 npm run mobile:lan
```

## 8. Test Credentials

All seeded users share the same password:

| Email                  | Password   | Name         |
|------------------------|------------|--------------|
| driver1@delivery.com   | Test1234!  | Alex Rivera  |
| driver2@delivery.com   | Test1234!  | Sam Chen     |
| driver3@delivery.com   | Test1234!  | Jordan Lee   |

## Troubleshooting

### Docker containers won't start

```bash
# Check if ports are already in use
lsof -i :5432
lsof -i :6379

# Reset volumes if database is corrupted
npm run docker:down
docker volume rm delivery_postgres_data delivery_redis_data
npm run docker:up
```

### Prisma migration fails

```bash
# Ensure Postgres is running and reachable
docker exec delivery-postgres pg_isready -U delivery

# Reset database (destroys all data)
cd delivery-backend
npx prisma migrate reset
```

### "Cannot find module 'delivery-shared'"

Build the shared package first:

```bash
npm run shared:build
```

### Mobile app cannot reach backend

- **Tunnel mode** (`npm run mobile`): Should work automatically.
- **LAN mode**: Ensure your device and machine are on the same network. Set `EXPO_PUBLIC_API_URL` to your machine's LAN IP (not `localhost`).
- Check that the backend is running and responding: `curl http://localhost:3000/health`

### Port 3000 already in use

```bash
# Find and kill the process
lsof -i :3000
kill -9 <PID>

# Or change the port in delivery-backend/.env
PORT=3001
```

### npm install fails with peer dependency errors

```bash
npm install --legacy-peer-deps
```
