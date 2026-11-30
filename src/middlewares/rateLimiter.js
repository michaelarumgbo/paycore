import crypto from "node:crypto";
import redis from "../config/redis.js";
import { STATUS_CODES } from "../constants.js";

export function createRateLimiter({
  windowMs = 60_000,
  maxRequests = 60,
  keyPrefix = "rl",
  failType = "open",
} = {}) {
  if (!["open", "closed"].includes(failType)) {
    throw new Error(
      `Invalid failType "${failType}". Expected "open" or "closed".`,
    );
  }
  return async function rateLimiterMiddleware(req, res, next) {
    try {
      const identifier = req.ip || "unknown";
      const key = `${keyPrefix}:${identifier}`;
      const now = Date.now();
      const windowStart = now - windowMs;
      const member = `${now}-${crypto.randomUUID()}`;

      // redis transanction
      const pipeline = redis.multi();
      pipeline.zremrangebyscore(key, 0, windowStart);
      pipeline.zcard(key);
      pipeline.zadd(key, now, member); // optimistically adding member (timestamp used as the score)
      pipeline.pexpire(key, windowMs);

      const results = await pipeline.exec();

      if (!results) throw new Error("Redis pipeline aborted");

      // check for errors
      for (const [error] of results) {
        if (error) throw error;
      }

      // current count before the current request
      const currentCount = results[1][1];

      // writing the rate-limit headers
      const remaining = Math.max(0, maxRequests - (currentCount + 1));
      res.setHeader("X-RateLimit-Limit", maxRequests);
      res.setHeader("X-RateLimit-Remaining", remaining);

      // check user can make this request
      if (currentCount >= maxRequests) {
        // remove the optimistacally adder member
        await redis.zrem(key, member);

        // fetch olderst timestamp for retry-after calaculation
        const oldest = await redis.zrange(key, 0, 0, "WITHSCORES");
        const oldestTimestamp = oldest.length >= 2 ? Number(oldest[1]) : now;
        const retryAfterSec = Math.max(
          1,
          Math.ceil((oldestTimestamp + windowMs - now) / 1000),
        );

        res.setHeader("Retry-After", retryAfterSec);

        return res.status(STATUS_CODES.RATE_LIMIT_EXCEEDED).json({
          error: `Too many requests. Please retry after ${retryAfterSec} second(s).`,
        });
      }

      return next();
    } catch (error) {
      if (failType === "open") {
        console.error("Rate Limiter error (failing open):", error.message);
        return next();
      } else if (failType === "closed") {
        console.error("Rate Limiter error (failing closed):", error.message);
        return res.status(STATUS_CODES.SERVER_ERROR).json({
          error: "An unexpected error occurred, try again in a while",
        });
      }
    }
  };
}

// limiter for general routes
export const generalLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 100,
  keyPrefix: "rl:general",
  failType: "open",
});

// limiter for transfer routes
export const transferRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
  keyPrefix: "rl:transfer",
  failType: "closed",
});
