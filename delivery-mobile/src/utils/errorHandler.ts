interface ApiError {
  code?: string;
  message?: string;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'object' && error !== null) {
    const e = error as ApiError;
    return e.message ?? 'An unexpected error occurred';
  }
  return 'An unexpected error occurred';
}

export function getErrorCode(error: unknown): string | undefined {
  if (error instanceof Error) {
    return (error as Error & { code?: string }).code;
  }
  return undefined;
}

export function isOverlapError(error: unknown): boolean {
  return getErrorCode(error) === 'time_overlap';
}

export function isJobUnavailableError(error: unknown): boolean {
  return getErrorCode(error) === 'job_unavailable';
}
