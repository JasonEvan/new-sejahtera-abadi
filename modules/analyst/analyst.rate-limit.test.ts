import {
  checkAnalystRateLimit,
  DEFAULT_RATE_LIMIT_MAX_REQUESTS,
  DEFAULT_RATE_LIMIT_WINDOW_MS,
} from "./analyst.rate-limit";

describe("analyst rate limiter", () => {
  it("allows requests up to the limit and rejects the next with retry advice", () => {
    const userId = 9101;
    const windowMs = 60_000;

    expect(
      checkAnalystRateLimit(userId, { maxRequests: 3, windowMs, now: 1000 }),
    ).toEqual({
      allowed: true,
      limit: 3,
      remaining: 2,
      retryAfterSeconds: 0,
    });
    expect(
      checkAnalystRateLimit(userId, { maxRequests: 3, windowMs, now: 2000 })
        .allowed,
    ).toBe(true);
    expect(
      checkAnalystRateLimit(userId, { maxRequests: 3, windowMs, now: 3000 })
        .allowed,
    ).toBe(true);

    expect(
      checkAnalystRateLimit(userId, { maxRequests: 3, windowMs, now: 4000 }),
    ).toEqual({
      allowed: false,
      limit: 3,
      remaining: 0,
      retryAfterSeconds: 57,
    });
  });

  it("allows requests again after the sliding window expires", () => {
    const userId = 9201;

    checkAnalystRateLimit(userId, { maxRequests: 1, now: 1000 });
    expect(
      checkAnalystRateLimit(userId, { maxRequests: 1, now: 60_999 }).allowed,
    ).toBe(false);
    expect(
      checkAnalystRateLimit(userId, { maxRequests: 1, now: 61_000 }).allowed,
    ).toBe(true);
  });

  it("tracks limits per user independently", () => {
    checkAnalystRateLimit(9301, { maxRequests: 1, now: 1000 });

    expect(
      checkAnalystRateLimit(9301, { maxRequests: 1, now: 2000 }).allowed,
    ).toBe(false);
    expect(
      checkAnalystRateLimit(9302, { maxRequests: 1, now: 2000 }).allowed,
    ).toBe(true);
  });

  it("uses 20 requests per minute by default", () => {
    const userId = 9401;
    for (let index = 0; index < DEFAULT_RATE_LIMIT_MAX_REQUESTS; index += 1) {
      expect(checkAnalystRateLimit(userId, { now: 1000 }).allowed).toBe(true);
    }

    const blocked = checkAnalystRateLimit(userId, { now: 1000 });
    expect(blocked).toMatchObject({
      allowed: false,
      limit: 20,
      remaining: 0,
    });
    expect(blocked.retryAfterSeconds).toBe(
      Math.ceil(DEFAULT_RATE_LIMIT_WINDOW_MS / 1000),
    );
  });
});
