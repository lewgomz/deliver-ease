# Authentication Flow

DeliverEase uses a JWT access + refresh token system with token rotation and compromise detection.

## Token Types

| Token          | Lifetime | Storage (Mobile)       | Purpose                    |
|----------------|----------|------------------------|----------------------------|
| Access token   | 15 min   | AsyncStorage           | Authorize API requests     |
| Refresh token  | 30 days  | AsyncStorage           | Obtain new token pairs     |

Both lifetimes are configurable via `JWT_ACCESS_EXPIRY` and `JWT_REFRESH_EXPIRY` in `.env`.

## Login

1. Client sends `POST /auth/login` with `{ email, password }`.
2. Server verifies the password against the bcrypt hash (cost factor 12).
3. Server generates a new token pair (access + refresh) and returns it with the user profile.

The access token payload contains `{ sub: userId, email }`.
The refresh token payload adds a `jti` (JWT ID) -- a random UUID used to track the token server-side.

## Token Pair Issuance

Each time tokens are issued (`login` or `refresh`):

1. A `jti` (UUID v4) is generated for the refresh token.
2. The `jti` is **SHA-256 hashed** before storage in the database.
3. A `RefreshToken` record is created with `{ userId, token: sha256(jti), expiresAt }`.
4. Both tokens are returned to the client.

The raw `jti` never touches the database -- only its hash is stored.

## Token Refresh and Rotation

```
POST /auth/refresh
Authorization: Bearer <refresh-token>
```

On each refresh:

1. Server decodes the refresh token and extracts `userId` and `jti`.
2. Server looks up `RefreshToken` where `userId` matches and `token = sha256(jti)` and `revokedAt IS NULL`.
3. If found and not expired: **revoke the old token** (set `revokedAt = now`), then issue a brand-new token pair.
4. The old refresh token is now permanently invalidated.

This is **token rotation** -- every refresh consumes the old token and produces a new one.

## Compromise Detection

If the server receives a refresh request with a `jti` that has already been revoked (used), it treats this as a potential token theft:

1. **All active refresh tokens for that user are revoked immediately.**
2. The request fails with `401 invalid_refresh_token`.
3. The user must log in again on all devices.

This works because a legitimate client would never reuse an already-rotated token. If a revoked token appears, it means either the original or a copy was stolen.

## Logout

```
POST /auth/logout
Authorization: Bearer <refresh-token>
```

Revokes the current refresh token by setting `revokedAt = now`. The access token remains valid until it expires naturally (up to 15 minutes).

## Mobile Interceptor (Token Refresh Queue)

The mobile app (`delivery-mobile/src/api/client.ts`) uses an Axios interceptor that handles 401 responses transparently:

1. **Request interceptor**: Attaches the access token from AsyncStorage to every request as `Authorization: Bearer <token>`.
2. **Response interceptor**: On a 401 response, triggers the refresh flow.

### Retry Queue Mechanism

When a 401 is received:

- If **no refresh is in progress**: Start refreshing. Set `isRefreshing = true`. Send `POST /auth/refresh` with the stored refresh token. On success, store the new tokens and replay the original request.
- If **a refresh is already in progress**: Queue the failed request in `refreshSubscribers`. When the refresh completes, all queued requests are replayed with the new access token.

This prevents multiple concurrent refresh calls when several requests fail simultaneously.

### Retry Limit

The interceptor tracks `refreshRetryCount` with a maximum of 2 retries. If refresh fails twice consecutively:

1. Both tokens are cleared from AsyncStorage.
2. The `authLogoutCallback` is invoked to redirect the user to the login screen.
3. The error message is "Session expired. Please log in again."

## Sequence Diagram: Token Refresh

```mermaid
sequenceDiagram
    participant App as Mobile App
    participant API as Backend
    participant DB as Database

    App->>API: API Request (expired AT)
    API-->>App: 401 Unauthorized

    App->>API: POST /auth/refresh (RT)
    API->>DB: Find token by sha256(jti)
    DB-->>API: Token record found

    API->>DB: Revoke old token (set revokedAt = now)
    API->>DB: Create new token record (new jti, sha256 hashed)
    API-->>App: New AT + RT (rotated)

    App->>API: Retry original request (with new AT)
    API-->>App: 200 OK

    rect rgb(80, 30, 30)
        Note over App,DB: Compromise scenario (reused token)
        App->>API: POST /auth/refresh (old RT)
        API->>DB: Find token by sha256(jti)
        DB-->>API: Token already revoked

        API->>DB: Revoke ALL user tokens (revokedAt = now for all)
        API-->>App: 401 invalid_refresh_token

        Note over App: Clear tokens, redirect to login
    end
```

## Security Summary

| Measure                  | Implementation                                         |
|--------------------------|--------------------------------------------------------|
| Password hashing         | bcrypt with cost factor 12                             |
| Token storage (server)   | SHA-256 hash of jti (raw token never stored)           |
| Token rotation           | Old refresh token revoked on every refresh             |
| Compromise detection     | Reuse of revoked token triggers full user token revoke |
| Transport                | HTTPS in production (CORS_ORIGIN configured)           |
| Access token lifetime    | 15 minutes (short-lived)                               |
| Refresh token lifetime   | 30 days                                                |
| Mobile retry limit       | 2 consecutive refresh failures triggers logout         |
