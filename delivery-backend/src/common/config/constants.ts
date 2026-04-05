export const RATE_LIMITS = {
  GLOBAL: { limit: 30, ttl: 60_000 },
  GLOBAL_HOURLY: { limit: 500, ttl: 3_600_000 },
  LOGIN: { limit: 5, ttl: 60_000 },
  REFRESH: { limit: 10, ttl: 60_000 },
  ACCEPT: { limit: 10, ttl: 60_000 },
  UPLOAD: { limit: 5, ttl: 60_000 },
  PACKAGES: { limit: 20, ttl: 60_000 },
};

export const JOB_CONFIG = {
  OVERLAP_SEVERITY_THRESHOLD: 0.5,
  MAX_UPLOAD_BYTES: 5 * 1024 * 1024,
  TRANSACTION_TIMEOUT_MS: 5_000,
};

export const JWT_DEFAULTS = {
  ACCESS_EXPIRY: '15m',
  REFRESH_EXPIRY: '30d',
};

export const ANALYTICS_DEFAULTS = {
  DEFAULT_RANGE_DAYS: 7,
  MS_PER_DAY: 86_400_000,
};
