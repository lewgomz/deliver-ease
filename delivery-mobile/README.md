# delivery-mobile

Expo React Native app for delivery drivers. Browse available jobs, accept them, and complete deliveries with turn-by-turn navigation, barcode scanning, and photo capture.

## Stack

| Component | Choice |
|---|---|
| Framework | Expo (managed workflow) |
| Language | TypeScript |
| Routing | expo-router (file-based) |
| UI | @gluestack-ui/themed v1 |
| API client | axios with JWT interceptor + silent refresh |
| Global state | Zustand |
| Server state | TanStack React Query |
| Maps | react-native-maps + expo-location |
| Camera / Scan | expo-camera (barcode + photo) |
| Forms | react-hook-form + zod |
| Haptics | expo-haptics |
| Secure storage | expo-secure-store |

## Setup

From the repo root, run `npm install` and start the backend first — see the [root README](../README.md).

Create the mobile env file:

```bash
echo "EXPO_PUBLIC_API_URL=http://localhost:3000" > .env
```

Then start the dev server:

```bash
npm run start
```

Press `i` for iOS Simulator, `a` for Android Emulator, or scan the QR code with the Expo Go app.

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | Backend API base URL | `http://localhost:3000` |
| `EXPO_PUBLIC_SSE_RECONNECT_INTERVAL` | SSE reconnect interval (ms) | `5000` |

## Screen Map

```
(auth)/
  login                    Sign in with email + password

(app)/
  index                    Home dashboard — stats, queue count
  jobs/
    index                  Available jobs list with expiry timers
    [jobId]                Job detail + Accept button
  queue/
    index                  Accepted jobs waiting to start
    [jobId]                Accepted job detail + Start / Drop buttons
  active/
    index                  Active job — ordered stop list + progress
    drive/[stopId]         Map navigation to stop
    stop/[stopId]/
      arrived              Arrived screen — notes, scan or skip
      scan                 Barcode scanner — package checklist
      photo                Camera — capture or skip delivery photo
    complete               Job completion summary
```

## State Management

### `authStore`
Persists `accessToken`, `refreshToken`, and `user` in `expo-secure-store`. The axios client reads the token from this store on every request.

### `queueStore`
Holds the driver's accepted jobs in memory. Exposes `wouldOverlap(job)` to give instant client-side feedback before attempting to accept a conflicting job.

### `activeJobStore`
State machine for the active delivery flow:

```
overview → driving → arrived → scanning → photo → [next stop: driving] → complete
```

Tracks current stop, completed stop IDs, skipped stop IDs, and per-stop package state. `markStopCompleted` and `markStopSkipped` automatically advance to the next pending stop or transition to `complete` when all stops are done.

## API Client

`src/api/client.ts` wraps axios with:

- **Request interceptor** — attaches `Authorization: Bearer <accessToken>` from the auth store.
- **401 interceptor** — silent token refresh with a subscriber queue. While a refresh is in-flight, concurrent 401 responses queue their retry callbacks. Once the new token arrives, all queued requests retry automatically. On refresh failure, the user is logged out.
- **Response unwrapping** — extracts `data` from the `ApiResponse<T>` envelope so callers receive the typed payload directly.

## Active Delivery Flow

1. Driver taps **Start Job** on an accepted job → navigates to `active/index`
2. Tap **Navigate to Stop** → `active/drive/[stopId]` shows a map with a route line and an "Open in Maps" deep-link for native navigation
3. Tap **I've Arrived** → calls `POST /stops/:id/arrive`, navigates to `arrived`
4. Tap **Scan Packages** → `active/stop/[stopId]/scan` opens the camera in barcode mode; each scan calls `POST /packages/scan-barcode` and marks the package in the store
5. Once all packages are scanned, tap **Continue** → calls `POST /stops/:id/complete`, navigates to `photo`
6. Capture or skip the delivery photo → navigates back to `active/index`; store advances `currentStopId` to the next pending stop
7. Repeat for each stop; when all stops are completed or skipped, **Complete Job** appears → calls `POST /jobs/:id/complete`

Stops can also be skipped from the `arrived` screen with a required reason.

## Scripts

| Command | Description |
|---|---|
| `npm run start` | Start Expo dev server |
| `npm run ios` | Start on iOS Simulator |
| `npm run android` | Start on Android Emulator |
