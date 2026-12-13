import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import app from "../app.js";
import { disconnectDatabase } from "./database.js";

test("Health endpoint returns 503 when MongoDB is disconnected", async (t) => {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, () => resolve()));

  t.after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  });

  const port = (server.address() as AddressInfo).port;
  const res = await fetch(`http://127.0.0.1:${port}/api/v1/health`);
  const body = (await res.json()) as {
    success: boolean;
    message: string;
    services: { database: string; redis: string };
  };

  assert.equal(mongoose.connection.readyState, 0);
  assert.equal(res.status, 503);
  assert.equal(body.success, false);
  assert.equal(body.services.database, "down");
});

test("disconnectDatabase is a safe no-op when already disconnected", async () => {
  assert.equal(mongoose.connection.readyState, 0);
  await assert.doesNotReject(() => disconnectDatabase());
});
