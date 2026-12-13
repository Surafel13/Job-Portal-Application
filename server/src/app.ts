import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import env from "./config/env.js";
import { redisClient } from "./config/redis.js";

const app = express();
app.set("trust proxy", 1);

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true
  })
);

// Middlewares

import errorMiddleware from "./middlewares/error.middleware.js";
import notFoundMiddleware from "./middlewares/notFound.middleware.js";
import loggerMiddleware from "./middlewares/logger.middleware.js";

app.use(loggerMiddleware)

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

app.get("/api/v1/health", (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const statusCode = dbReady ? 200 : 503;

  res.status(statusCode).json({
    success: dbReady,
    message: dbReady
      ? "Job Portal API is running"
      : "Database connection unavailable",
    services: {
      database: dbReady ? "up" : "down",
      redis: redisClient.isReady ? "up" : "down",
    },
  });
});


// routes

import router from "./routes/index.routes.js";

app.use("/api/v1", router)



app.use(notFoundMiddleware)
app.use(errorMiddleware)


export default app;
