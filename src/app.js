import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import redis from "./config/redis.js";
import pool from "./config/db.js";
import { generalLimiter } from "./middlewares/rateLimiter.js";
import errorMiddleware from "./middlewares/errorMiddleware.js";
import { NotFoundError } from "./errors.js";
import generalRouter from "./routes/index.js";

const app = express();
app.set("trust proxy", 1);
const prod = process.env.NODE_ENV === "PRODUCTION";

app.use(helmet());
app.use(express.json());
app.use(
  cors({
    origin: prod ? process.env.CLIENT_URL : true,
    credentials: true,
  }),
);

// Routes
const base_url = "/api/v1";
app.get(`${base_url}/health`, generalLimiter, async (req, res) => {
  const uptime = {
    days: Math.floor(process.uptime() / 86400),
    hrs: Math.floor((process.uptime() % 3600) / 60),
    mins: Math.floor((process.uptime() % 86400) / 3600),
    seconds: Math.floor(process.uptime() % 60),
  };

  let pg_response;
  let start;
  let end;
  let pg_responseTime;
  try {
    start = performance.now();
    await pool.query("SELECT 1");
    end = performance.now();
    pg_responseTime = (end - start).toFixed(2);

    pg_response = "healthy";
  } catch (error) {
    pg_response = "unhealthy";
  }
  start = performance.now();
  const redis_response =
    (await redis.ping()) == "PONG" ? "healthy" : "unhealthy";
  end = performance.now();
  const redis_response_time = (end - start).toFixed(2);
  return res.status(200).json({
    status:
      pg_response == redis_response && redis_response == "healthy"
        ? "healthy"
        : "unhealthy",
    timestamp: new Date(Date.now()),
    uptime: `${uptime.days}d:${uptime.hrs}h:${uptime.mins}m:${uptime.seconds}s`,
    services: {
      api: {
        status: "healthy",
      },
      postgresql: {
        status: pg_response,
        responseTime: `${pg_responseTime}ms`,
      },
      redis: {
        status: redis_response,
        responseTime: `${redis_response_time}ms`,
      },
    },
  });
});
app.use(base_url, generalRouter);

// not found routes and error handler
app.use((req, res, next) => next(NotFoundError("Route Not Found")));
app.use(errorMiddleware);

export default app;
