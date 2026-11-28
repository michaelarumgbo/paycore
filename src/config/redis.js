import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    const jitter = Math.floor(Math.random() * 200);
    const delay = Math.min(times * 100, 5000);
    return delay + jitter;
  },
});

redis.on("connect", () => {
  console.log("Redis connected");
});

redis.on("error", (error) => {
  console.error("Redis connection error:", error);
});

export default redis;
