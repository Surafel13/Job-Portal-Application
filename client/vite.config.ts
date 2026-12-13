import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const envDir = fs.existsSync(path.join(rootDir, ".env")) ? rootDir : __dirname;

function validateBuildEnv(env: Record<string, string>) {
  const apiUrl = env.VITE_API_URL?.trim();
  if (apiUrl && !apiUrl.startsWith("/")) {
    let parsed: URL;
    try {
      parsed = new URL(apiUrl);
    } catch {
      throw new Error(`Invalid VITE_API_URL: "${apiUrl}"`);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error(`Invalid VITE_API_URL protocol: "${parsed.protocol}"`);
    }
  }

  const socketUrl = env.VITE_SOCKET_URL?.trim();
  if (socketUrl) {
    let parsed: URL;
    try {
      parsed = new URL(socketUrl);
    } catch {
      throw new Error(`Invalid VITE_SOCKET_URL: "${socketUrl}"`);
    }
    if (!["http:", "https:", "ws:", "wss:"].includes(parsed.protocol)) {
      throw new Error(`Invalid VITE_SOCKET_URL protocol: "${parsed.protocol}"`);
    }
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, "");
  validateBuildEnv({ ...env, ...process.env } as Record<string, string>);

  const apiPort = Number(env.PORT || process.env.PORT || 5000);
  const vitePort = Number(env.VITE_PORT || process.env.VITE_PORT || 5173);
  const apiTarget = `http://127.0.0.1:${apiPort}`;

  return {
    envDir,
    plugins: [react(), tailwindcss()],
    server: {
      port: vitePort,
      proxy: {
        "/api": {
          target: apiTarget,
          changeOrigin: true,
        },
        "/socket.io": {
          target: apiTarget,
          ws: true,
        },
      },
    },
  };
});
