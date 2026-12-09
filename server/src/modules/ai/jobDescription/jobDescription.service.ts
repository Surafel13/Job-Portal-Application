import { ApiError } from "../../../utils/ApiError.js";
import EmployerRepository from "../../employer/employer.repository.js";
import {
  backoffDelayMs,
  classifyGeminiFailure,
  geminiHttpOptions,
  GEMINI_MAX_ATTEMPTS,
  logGeminiFailure,
  retryTransient,
  sleep,
  toGeminiApiError,
  type Sleep,
} from "../gemini/geminiErrors.js";
import {
  jobDescriptionPrompt,
  jobDescriptionSystemInstruction,
} from "../prompt/jobDescription.prompt.js";
import type {
  IGeneratedJobDescription,
  JobDescriptionStreamEvent,
} from "./jobDescription.interface.js";
import { parseGeneratedJobDescription } from "./jobDescription.parser.js";
import type { GenerateJobDescriptionInput } from "./jobDescription.validation.js";

// Resolved from GEMINI_MODEL inside the Gemini calls below (default gemini-2.5-flash).

const baseConfig = {
  systemInstruction: jobDescriptionSystemInstruction,
  responseMimeType: "application/json",
  temperature: 0.6,
  httpOptions: geminiHttpOptions,
};

type TextGenerator = (
  input: GenerateJobDescriptionInput,
) => Promise<string | undefined>;

export type TextStreamer = (
  input: GenerateJobDescriptionInput,
  signal?: AbortSignal,
) => AsyncIterable<string> | Promise<AsyncIterable<string>>;

export type JobDescriptionDeps = {
  sleep?: Sleep;
  maxAttempts?: number;
};

const generateWithGemini: TextGenerator = async (input) => {
  const { gemini, GEMINI_MODEL } = await import("../../../config/gemini.js");

  const response = await gemini.models.generateContent({
    model: GEMINI_MODEL,
    contents: jobDescriptionPrompt(input),
    config: baseConfig,
  });

  return response.text;
};

const streamWithGemini: TextStreamer = async (input, signal) => {
  const { gemini, GEMINI_MODEL } = await import("../../../config/gemini.js");

  const stream = await gemini.models.generateContentStream({
    model: GEMINI_MODEL,
    contents: jobDescriptionPrompt(input),
    config: { ...baseConfig, ...(signal ? { abortSignal: signal } : {}) },
  });

  return (async function* () {
    try {
      for await (const chunk of stream) {
        if (signal?.aborted) return;
        const text = chunk.text;
        if (text) yield text;
      }
    } catch (error) {
      // Client disconnect aborts the request; that is not a stream failure.
      if (signal?.aborted) return;
      throw error;
    }
  })();
};

export class JobDescriptionService {
  constructor(
    private readonly employerRepository = new EmployerRepository(),
    private readonly generateText: TextGenerator = generateWithGemini,
    private readonly streamText: TextStreamer = streamWithGemini,
    private readonly deps: JobDescriptionDeps = {},
  ) {}

  private async assertVerifiedEmployer(userId: string): Promise<void> {
    const employer = await this.employerRepository.findByRecruiterId(userId);

    if (!employer) {
      throw new ApiError(404, "No employer profile found for this account.");
    }

    if (employer.verificationStatus !== "verified") {
      throw new ApiError(
        403,
        "Your employer account must be verified before you can generate job descriptions.",
      );
    }
  }

  private dedupeSkills(
    input: GenerateJobDescriptionInput,
  ): GenerateJobDescriptionInput {
    const seen = new Set<string>();
    const skills = input.skills.filter((skill) => {
      const key = skill.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return { ...input, skills };
  }

  async generate(
    userId: string,
    input: GenerateJobDescriptionInput,
  ): Promise<IGeneratedJobDescription> {
    await this.assertVerifiedEmployer(userId);
    const prepared = this.dedupeSkills(input);

    const text = await retryTransient(() => this.generateText(prepared), {
      maxAttempts: this.deps.maxAttempts ?? GEMINI_MAX_ATTEMPTS,
      sleep: this.deps.sleep,
      scope: "Job description generation",
    });

    if (!text) {
      throw new ApiError(
        502,
        "The AI service returned an empty response. Please try again.",
      );
    }

    return parseGeneratedJobDescription(text);
  }

  /**
   * Authorization runs eagerly so callers can still answer with a normal JSON
   * error before opening an SSE response. The returned generator then yields
   * real Gemini chunks and ends with a validated `done` event. It finishes
   * silently when `signal` aborts.
   */
  async openStream(
    userId: string,
    input: GenerateJobDescriptionInput,
    signal?: AbortSignal,
  ): Promise<AsyncGenerator<JobDescriptionStreamEvent, void, undefined>> {
    await this.assertVerifiedEmployer(userId);
    return this.run(this.dedupeSkills(input), signal);
  }

  private async *run(
    input: GenerateJobDescriptionInput,
    signal?: AbortSignal,
  ): AsyncGenerator<JobDescriptionStreamEvent, void, undefined> {
    const maxAttempts = this.deps.maxAttempts ?? GEMINI_MAX_ATTEMPTS;
    const wait = this.deps.sleep ?? sleep;
    let text = "";
    let attempt = 0;

    while (attempt < maxAttempts) {
      attempt += 1;
      try {
        const iterable = await Promise.resolve(this.streamText(input, signal));
        for await (const piece of iterable) {
          if (signal?.aborted) return;
          if (!piece) continue;
          text += piece;
          yield { type: "chunk", text: piece };
        }
        break;
      } catch (error) {
        if (signal?.aborted) return;
        if (error instanceof ApiError) throw error;

        const failure = classifyGeminiFailure(error, {
          callerAborted: signal?.aborted ?? false,
        });
        // A partial stream cannot be retried without duplicating text already sent.
        const willRetry =
          failure.retryable && text.length === 0 && attempt < maxAttempts;
        logGeminiFailure("Job description streaming", error, {
          attempt,
          willRetry,
        });
        if (!willRetry) throw toGeminiApiError(failure);

        try {
          const delay = Math.min(
            2_000,
            Math.max(backoffDelayMs(attempt), failure.retryAfterMs ?? 0),
          );
          await wait(delay, signal);
        } catch {
          if (signal?.aborted) return;
          throw toGeminiApiError(failure);
        }
      }
    }

    if (signal?.aborted) return;

    if (!text) {
      throw new ApiError(
        502,
        "The AI service returned an empty response. Please try again.",
      );
    }

    yield { type: "done", result: parseGeneratedJobDescription(text) };
  }
}

export const jobDescriptionService = new JobDescriptionService();

export default jobDescriptionService;
