import dotenv from "dotenv";
import app from "./app.js";
import pool from "./config/db.js";
import redis from "./config/redis.js";

dotenv.config();

const port = process.env.PORT || 3000;

const startServer = async () => {
  try {
    await pool.query("SELECT 1");
    if ((await redis.ping()) !== "PONG") {
      throw new Error("Redis is not online");
    }
    return app.listen(port, () => {
      console.log(`Server is running on PORT: ${port}`);
    });
  } catch (error) {
    console.log("Error Starting Server:", error.message);
  }
};
const server = await startServer();

let isShuttingDown = false;

// graceful shutdown
const shutdown = async (signal) => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log(`${signal} signal recieved. Shutting down gracefully`);

  const forceShutdown = setTimeout(() => {
    console.error("Shutdown timeout, Forcing Closure....");

    server.closeAllConnections();
  }, 10000);

  forceShutdown.unref();

  server.close(async (error) => {
    clearTimeout(forceShutdown);
    try {
      if (error) throw error;

      console.log("HTTP server closed");
      await pool.end();
      await redis.quit();
      // redis close goes here

      console.log("All connections closed successfully.");

      process.exit(0);
    } catch (error) {
      console.error("Error during shutdown:", error);
      process.exit(1);
    }
  });

  server.closeIdleConnections();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
