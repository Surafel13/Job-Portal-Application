import { GoogleGenAI } from "@google/genai";
import env from "./env.js";

const geminiApiKey = env.GEMINI_API_KEY;

if (!geminiApiKey) {
  throw new Error("GEMINI_API_KEY is not defined in environment variables.");
}

/** Free-tier Flash model. Override with GEMINI_MODEL; never defaults to a Pro model. */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";

export const GEMINI_MODEL = DEFAULT_GEMINI_MODEL;

export const gemini = new GoogleGenAI({
  apiKey: geminiApiKey,
});
