import type { Request, Response } from "express";
import asyncHandler from "../../../utils/asyncHandler.js";
import sendResponse from "../../../utils/sendResponse.js";
import { ApiError } from "../../../utils/ApiError.js";
import { openSse } from "../../../utils/sse.js";
import {
  classifyGeminiFailure,
  logGeminiFailure,
  toGeminiApiError,
} from "../gemini/geminiErrors.js";
import jobDescriptionService, {
  type JobDescriptionService,
} from "./jobDescription.service.js";
import type { JobDescriptionStreamEvent } from "./jobDescription.interface.js";
import type { GenerateJobDescriptionInput } from "./jobDescription.validation.js";

type DescriptionService = Pick<
  JobDescriptionService,
  "generate" | "openStream"
>;

export class JobDescriptionController {
  constructor(
    private readonly service: DescriptionService = jobDescriptionService,
  ) {}

  generate = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      if (!req.user) {
        throw new ApiError(401, "Authentication required.");
      }

      const result = await this.service.generate(
        req.user.userId,
        req.body as GenerateJobDescriptionInput,
      );

      sendResponse(res, 200, "Job description generated successfully.", result);
    },
  );

  stream = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required.");
    }

    // Abort upstream work when the client goes away before we finish.
    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableFinished) controller.abort();
    });

    // May throw ApiError -> regular JSON error response (headers not sent yet).
    const events = await this.service.openStream(
      req.user.userId,
      req.body as GenerateJobDescriptionInput,
      controller.signal,
    );

    if (controller.signal.aborted) {
      await events.return(undefined);
      return;
    }

    // Resolve the first event before committing HTTP 200. Upstream 429, 503,
    // and timeouts then stay normal JSON responses instead of a silent SSE success.
    let current: IteratorResult<JobDescriptionStreamEvent>;
    try {
      current = await events.next();
    } catch (error) {
      if (controller.signal.aborted) return;
      throw asStreamApiError(error);
    }

    if (controller.signal.aborted) {
      await events.return(undefined);
      return;
    }

    if (current.done) {
      throw new ApiError(
        502,
        "The AI service returned an empty response. Please try again.",
      );
    }

    const sse = openSse(res);
    let terminal = false;

    const canWrite = () => !res.writableEnded && !res.destroyed;

    const sendError = (error: unknown) => {
      if (!canWrite()) return;
      const apiError = asStreamApiError(error);
      terminal = true;
      try {
        sse.send("error", {
          message: apiError.message,
          statusCode: apiError.statusCode,
        });
      } catch {
        // The socket can die between the status check and the write.
        // close() in finally still ends the response.
      }
    };

    try {
      while (!current.done) {
        if (controller.signal.aborted) break;
        const event = current.value;
        if (event.type === "chunk") {
          sse.send("chunk", { text: event.text });
        } else {
          terminal = true;
          sse.send("done", event.result);
        }
        current = await events.next();
      }
    } catch (error) {
      // HTTP 200 is already committed. A mid-stream generateContentStream
      // failure must still surface as an SSE error before the socket closes.
      // Client disconnect aborts the signal and the response is going away.
      if (!controller.signal.aborted) sendError(error);
    } finally {
      if (!terminal && !controller.signal.aborted && canWrite()) {
        sendError(
          new ApiError(
            502,
            "The AI stream ended unexpectedly. Please try again.",
          ),
        );
      }
      if (res.headersSent) sse.close();
      await events.return(undefined).catch(() => undefined);
    }
  });
}

function asStreamApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  logGeminiFailure("Unexpected job description stream error", error, {
    attempt: 1,
    willRetry: false,
  });
  return toGeminiApiError(classifyGeminiFailure(error));
}

export const jobDescriptionController = new JobDescriptionController();

export default jobDescriptionController;
