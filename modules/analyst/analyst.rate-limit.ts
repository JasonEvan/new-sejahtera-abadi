export const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 20;
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
const CLEANUP_THRESHOLD = 500;

export type AnalystRateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
};

const requestTimestampsByUser = new Map<number, number[]>();

export function checkAnalystRateLimit(
  userId: number,
  options: {
    maxRequests?: number;
    windowMs?: number;
    now?: number;
  } = {},
): AnalystRateLimitResult {
  const maxRequests = options.maxRequests ?? DEFAULT_RATE_LIMIT_MAX_REQUESTS;
  const windowMs = options.windowMs ?? DEFAULT_RATE_LIMIT_WINDOW_MS;
  const now = options.now ?? Date.now();
  const cutoff = now - windowMs;

  const recent = (requestTimestampsByUser.get(userId) ?? []).filter(
    (timestamp) => timestamp > cutoff,
  );

  if (recent.length >= maxRequests) {
    requestTimestampsByUser.set(userId, recent);
    const retryAfterMs = recent[0] + windowMs - now;
    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }

  recent.push(now);
  requestTimestampsByUser.set(userId, recent);

  if (requestTimestampsByUser.size > CLEANUP_THRESHOLD) {
    for (const [key, timestamps] of requestTimestampsByUser) {
      if (timestamps.every((timestamp) => timestamp <= cutoff)) {
        requestTimestampsByUser.delete(key);
      }
    }
  }

  return {
    allowed: true,
    limit: maxRequests,
    remaining: maxRequests - recent.length,
    retryAfterSeconds: 0,
  };
}
