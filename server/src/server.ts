import http from "node:http";
import app from "./app.js";
import env from "./config/env.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";
import { redisClient, disconnectRedis } from "./config/redis.js";
import { initSocketServer } from "./socket/socket.server.js";

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase();
        redisClient
          .connect()
          .catch((error) =>
            console.error("Redis initial connect failed:", error.message),
          );

    const server = http.createServer(app);
    initSocketServer(server);

    server.listen(env.PORT, () => {
      console.log(`Server running on http://localhost:${env.PORT}`);
    });

    const shutdown = async (signal: string): Promise<void> => {
      console.log(`Received ${signal}. Shutting down gracefully...`);
      const forceExit = setTimeout(() => {
        console.error("Graceful shutdown timed out; forcing exit.");
        process.exit(1);
      }, 8000);
      forceExit.unref();

      server.close(async () => {
        try {
          await disconnectRedis();
          await disconnectDatabase();
          clearTimeout(forceExit);
          console.log("Server shutdown completed.");
          process.exit(0);
        } catch (error) {
          console.error("Error during server shutdown:", error);
          process.exit(1);
        }
      });
      server.closeIdleConnections?.();
    };

    process.once("SIGTERM", () => void shutdown("SIGTERM"));
    process.once("SIGINT", () => void shutdown("SIGINT"));
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
