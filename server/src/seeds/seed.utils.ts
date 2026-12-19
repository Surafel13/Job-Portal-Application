import path from "node:path";
import { pathToFileURL } from "node:url";
import { connectDatabase, disconnectDatabase } from "../config/database.js";

export const isDirectExecution = (metaUrl: string): boolean => {
  const entry = process.argv[1];
  if (!entry) return false;
  return pathToFileURL(path.resolve(entry)).href === metaUrl;
};

export const runSeedCli = async (label: string, task: () => Promise<void>): Promise<void> => {
  try {
    await connectDatabase();
    await task();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[seed:${label}] Failed: ${message}`);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
};
