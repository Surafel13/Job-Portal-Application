import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";

import env from "./config/env.js";
import { redisClient } from "./config/redis.js";

// Middlewares
import errorMiddleware from "./middlewares/error.middleware.js";
import notFoundMiddleware from "./middlewares/notFound.middleware.js";
import loggerMiddleware from "./middlewares/logger.middleware.js";
import { maintenanceMiddleware } from "./middlewares/settings.middleware.js";

// Routes
import router from "./routes/index.routes.js";

const app = express();

// Security
app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);

// Logging
app.use(loggerMiddleware);

// Body parsers
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

// Health check
app.get("/api/v1/health", (_req, res) => {
  const databaseStatus =
    mongoose.connection.readyState === 1 ? "up" : "down";

  const redisStatus = redisClient.isReady ? "up" : "down";

  const isHealthy =
    databaseStatus === "up" && redisStatus === "up";

  return res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    message: isHealthy
      ? "Job Portal API is healthy"
      : "Job Portal API is unhealthy",
    services: {
      database: databaseStatus,
      redis: redisStatus,
    },
  });
});

// Blocks everything except super admins while maintenance mode is on.
app.use(maintenanceMiddleware);

// API routes
app.use("/api/v1", router);

// Not found handler
app.use(notFoundMiddleware);

// Global error handler
app.use(errorMiddleware);

export default app;
