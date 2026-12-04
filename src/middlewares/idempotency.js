import crypto from "node:crypto";
import redis from "../config/redis.js";
import { STATUS_CODES } from "../constants.js";
import {
  BadRequestError,
  ConflictError,
  UnProcessableEntityError,
} from "../errors";

const CACHE_TTL_SECONDS = 86_000;
const PROCESSING_LOCK_TTL_SECONDS = 60;
const MAX_KEY_LENGTH = 128;

// hash function to detect same key with different body
function hashPayload(body) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(body ?? {}))
    .digest("hex");
}

export async function idempotencyMiddleware(req, res, next) {
  if (!["POST", "PATCH", "PUT", "DELETE"].includes(req.method)) {
    return next();
  }

  const rawKey = req.get("Idempotency-Key");
  if (!rawKey || typeof rawKey != "string" || !rawKey.trim()) {
    return new BadRequestError("Idempotency-Key header is required");
  }

  const idempotencyKey = rawKey.trim();
  if (idempotencyKey.length > MAX_KEY_LENGTH) {
    throw new BadRequestError(
      `Idempotency key is longer than the required ${MAX_KEY_LENGTH} chars`,
    );
  }

  const redisKey = `idem:${req.ip}:${req.method}:${req.baseUrl}:${req.path}:${idempotencyKey}`;
  const requestHash = hashPayload(req.body);

  try {
    const initialRecord = JSON.stringify({
      status: "PROCESSING",
      requestHash,
    });

    const acquired = await redis.set(
      redisKey,
      initialRecord,
      "EX",
      PROCESSING_LOCK_TTL_SECONDS,
      "NX",
    );

    if (!acquired) {
      const existingRaw = await redis.get(redisKey);

      if (!existingRaw) {
        throw new ConflictError("Request Conflict, please try again");
      }

      const existing = JSON.parse(existingRaw);

      // check sender is not using same key and different payload
      if (existing.requestHash !== requestHash) {
        throw new UnProcessableEntityError(
          "Idempotency-Key reused with different payload",
        );
      }

      if (existing.status === "PROCESSING") {
        throw new ConflictError("Request is currently being processed");
      }

      res.set("Idempotent-Replayed", "true");
      return res.status(existing.statusCode).json(existing.body);
    }

    // intercept res.json
    const originalJson = res.json.bind(res);
    let finialized = false;
    res.json = async (body) => {
      if (!finialized) {
        finalized = true;

        try {
          if (res.statusCode >= 500) {
            await redis.del(redisKey);
          } else {
            const completedRecord = JSON.stringify({
              status: "COMPLETED",
              requestHash,
              statusCode: res.statusCode,
              body,
            });

            await redis.set(redisKey, completedRecord, "EX", CACHE_TTL_SECONDS);
          }
        } catch (redisError) {
          console.error(
            "[Idempotency] Failed to finalise Redis Key:",
            redisError,
          );
        }
      }

      return originalJson(body);
    };
    res.on("close", () => {
      if (!finalized && !res.writableEnded) {
        redis.del(redisKey).catch((err) => {
          console.error("[Idempotency] Failed to clean up aborted key:", err);
        });
      }
    });

    return next();
  } catch (error) {
    return next(error);
  }
}
