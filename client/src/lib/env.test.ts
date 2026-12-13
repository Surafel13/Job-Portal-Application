import test from "node:test";
import assert from "node:assert/strict";
import { parseClientEnv } from "./env.ts";

test("parseClientEnv defaults VITE_API_URL to /api/v1 when unset or blank", () => {
  assert.equal(parseClientEnv({}).VITE_API_URL, "/api/v1");
  assert.equal(parseClientEnv({ VITE_API_URL: "   " }).VITE_API_URL, "/api/v1");
});

test("parseClientEnv accepts valid relative or absolute URLs", () => {
  const parsed = parseClientEnv({
    VITE_API_URL: "https://api.example.com/api/v1",
    VITE_SOCKET_URL: "wss://api.example.com",
  });
  assert.equal(parsed.VITE_API_URL, "https://api.example.com/api/v1");
  assert.equal(parsed.VITE_SOCKET_URL, "wss://api.example.com");
});

test("parseClientEnv rejects invalid VITE_API_URL or VITE_SOCKET_URL", () => {
  assert.throws(
    () => parseClientEnv({ VITE_API_URL: "not-a-valid-url" }),
    /VITE_API_URL/,
  );
  assert.throws(
    () => parseClientEnv({ VITE_SOCKET_URL: "ftp://invalid-scheme" }),
    /VITE_SOCKET_URL/,
  );
});
