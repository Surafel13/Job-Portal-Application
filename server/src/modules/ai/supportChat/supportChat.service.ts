import { ApiError } from "../../../utils/ApiError.js";
import logger from "../../../utils/logger.js";
import { supportSystemInstruction } from "../prompt/supportChat.prompt.js";
import SupportContextRepository from "./supportChat.context.repository.js";
import { DEFAULT_CONVERSATION_TITLE } from "./supportChat.model.js";
import {
  supportChatRepository,
  type SupportChatRepository,
} from "./supportChat.repository.js";
import type {
  ISupportConversation,
  ISupportConversationSummary,
  ISupportMessage,
  SupportChatRole,
  SupportChatStreamEvent,
  SupportContext,
} from "./supportChat.interface.js";

// Same model string as the other AI services; change them together.
const SUPPORT_CHAT_MODEL = "gemini-3.8-flash";

const MAX_MESSAGES_PER_CONVERSATION = 100;
const MAX_CONVERSATIONS_PER_USER = 50;
const MAX_HISTORY_TURNS = 20;
const MAX_HISTORY_CHARS = 12_000;
const MAX_REPLY_CHARS = 8_000;
const CONTEXT_TTL_SECONDS = 60;

export interface GeminiContent {
  role: "user" | "model";
  parts: { text: string }[];
}

export interface SupportGenerationRequest {
  systemInstruction: string;
  contents: GeminiContent[];
}

export type SupportStreamer = (
  request: SupportGenerationRequest,
  signal?: AbortSignal,
) => AsyncIterable<string>;

export interface ContextCache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
}

type ChatRepo = Pick<
  SupportChatRepository,
  | "create"
  | "findOwned"
  | "listByUser"
  | "appendMessages"
  | "clearMessages"
  | "deleteOwned"
  | "pruneOldest"
>;
type ContextRepo = Pick<
  SupportContextRepository,
  "getWorkerContext" | "getEmployerContext"
>;

export interface ChatUser {
  userId: string;
  role: SupportChatRole;
}

const streamWithGemini: SupportStreamer = async function* (request, signal) {
  const { gemini } = await import("../../../config/gemini.js");

  const stream = await gemini.models.generateContentStream({
    model: SUPPORT_CHAT_MODEL,
    contents: request.contents,
    config: {
      systemInstruction: request.systemInstruction,
      temperature: 0.4,
      maxOutputTokens: 1024,
      ...(signal ? { abortSignal: signal } : {}),
    },
  });

  for await (const chunk of stream) {
    if (signal?.aborted) return;
    const text = chunk.text;
    if (text) yield text;
  }
};

// cache.js pulls in the Redis client (and env validation), so load it lazily.
const redisCache: ContextCache = {
  async get<T>(key: string) {
    const { getCache } = await import("../../../utils/cache.js");
    return getCache<T>(key);
  },
  async set<T>(key: string, value: T, ttlSeconds: number) {
    const { setCache } = await import("../../../utils/cache.js");
    await setCache(key, value, ttlSeconds);
  },
};

const STATIC_SUGGESTIONS: Record<SupportChatRole, string[]> = {
  worker: [
    "How can I improve my chances of getting shortlisted?",
    "Help me write a strong professional summary",
    "How do I find jobs that match my skills?",
    "What do the application statuses mean?",
    "Give me tips for a cover letter",
    "How should I prepare for an interview?",
  ],
  employer: [
    "How do I write an effective job post?",
    "How does the AI job description assistant work?",
    "How should I screen and manage applicants?",
    "What do the application statuses mean?",
    "How do I get my employer account verified?",
    "Give me tips for structuring an interview process",
  ],
};

/** Merge consecutive same-role turns so Gemini always sees alternating roles. */
export const buildContents = (
  history: Pick<ISupportMessage, "role" | "content">[],
  userMessage: string,
): GeminiContent[] => {
  const turns = [
    ...history.slice(-MAX_HISTORY_TURNS),
    { role: "user" as const, content: userMessage },
  ];

  // Trim from the oldest side until under the character budget.
  let total = turns.reduce((n, t) => n + t.content.length, 0);
  while (turns.length > 1 && total > MAX_HISTORY_CHARS) {
    total -= turns.shift()!.content.length;
  }
  while (turns.length > 1 && turns[0].role !== "user") turns.shift();

  const contents: GeminiContent[] = [];
  for (const turn of turns) {
    const role = turn.role === "assistant" ? "model" : "user";
    const last = contents.at(-1);
    if (last && last.role === role) last.parts.push({ text: turn.content });
    else contents.push({ role, parts: [{ text: turn.content }] });
  }
  return contents;
};

const makeTitle = (message: string): string => {
  const flat = message.replace(/\s+/g, " ").trim();
  return flat.length > 60
    ? `${flat.slice(0, 57)}…`
    : flat || DEFAULT_CONVERSATION_TITLE;
};

export class SupportChatService {
  constructor(
    private readonly repository: ChatRepo = supportChatRepository,
    private readonly contextRepository: ContextRepo = new SupportContextRepository(),
    private readonly streamText: SupportStreamer = streamWithGemini,
    private readonly cache: ContextCache = redisCache,
  ) {}

  /* ------------------------------ read APIs ------------------------------ */

  async listConversations(
    userId: string,
  ): Promise<ISupportConversationSummary[]> {
    return this.repository.listByUser(userId);
  }

  async getConversation(
    userId: string,
    id: string,
  ): Promise<ISupportConversation> {
    const conversation = await this.repository.findOwned(userId, id);
    if (!conversation) throw new ApiError(404, "Conversation not found.");
    return conversation;
  }

  async clearConversation(
    userId: string,
    id: string,
  ): Promise<ISupportConversation> {
    const cleared = await this.repository.clearMessages(userId, id);
    if (!cleared) throw new ApiError(404, "Conversation not found.");
    return cleared;
  }

  async deleteConversation(userId: string, id: string): Promise<void> {
    const deleted = await this.repository.deleteOwned(userId, id);
    if (!deleted) throw new ApiError(404, "Conversation not found.");
  }

  async getSuggestions(user: ChatUser): Promise<string[]> {
    const context = await this.getContext(user);
    const dynamic: string[] = [];

    if (context?.role === "worker") {
      if (!context.canApplyToJobs) {
        dynamic.push(
          "What do I still need to finish before I can apply to jobs?",
        );
      }
      if ((context.applicationsByStatus.interview ?? 0) > 0) {
        dynamic.push("How do I prepare for my upcoming interview?");
      }
      if (context.totalApplications === 0 && context.canApplyToJobs) {
        dynamic.push("Which jobs should I apply to first?");
      }
    } else if (context?.role === "employer") {
      if (context.verificationStatus !== "verified") {
        dynamic.push("Why can't I post jobs yet and what happens next?");
      }
      if ((context.applicationsByStatus.pending ?? 0) > 0) {
        dynamic.push("How should I review my pending applicants?");
      }
      if (context.totalJobs === 0) {
        dynamic.push("Help me create my first job post");
      }
    }

    return [...new Set([...dynamic, ...STATIC_SUGGESTIONS[user.role]])].slice(
      0,
      6,
    );
  }

  /* ------------------------------- chat APIs ------------------------------ */

  /**
   * Validation, ownership and limits run eagerly so the controller can still
   * answer with a normal JSON error before opening the SSE response.
   */
  async openStream(
    user: ChatUser,
    input: { conversationId?: string; message: string },
    signal?: AbortSignal,
  ): Promise<AsyncGenerator<SupportChatStreamEvent, void, undefined>> {
    const message = input.message.trim();
    if (!message) throw new ApiError(400, "Message cannot be empty.");

    let conversation: ISupportConversation;
    let created = false;

    if (input.conversationId) {
      const existing = await this.repository.findOwned(
        user.userId,
        input.conversationId,
      );
      if (!existing) throw new ApiError(404, "Conversation not found.");
      if (existing.messages.length >= MAX_MESSAGES_PER_CONVERSATION) {
        throw new ApiError(
          400,
          "This conversation has reached its length limit. Please start a new conversation.",
        );
      }
      conversation = existing;
    } else {
      conversation = await this.repository.create({
        userId: user.userId,
        userRole: user.role,
      });
      created = true;
      await this.repository.pruneOldest(
        user.userId,
        MAX_CONVERSATIONS_PER_USER,
      );
    }

    return this.run(user, conversation, message, created, signal);
  }

  /** Non-streaming variant (fallback for clients without SSE). */
  async sendMessage(
    user: ChatUser,
    input: { conversationId?: string; message: string },
  ) {
    let done: Extract<SupportChatStreamEvent, { type: "done" }> | undefined;
    for await (const event of await this.openStream(user, input)) {
      if (event.type === "done") done = event;
    }
    if (!done) throw new ApiError(502, "The assistant did not return a reply.");
    return done;
  }

  private async *run(
    user: ChatUser,
    conversation: ISupportConversation,
    message: string,
    created: boolean,
    signal?: AbortSignal,
  ): AsyncGenerator<SupportChatStreamEvent, void, undefined> {
    const conversationId = String(conversation._id);
    let completed = false;

    try {
      yield { type: "meta", conversationId };

      let reply = "";
      try {
        const context = await this.getContext(user);
        const request: SupportGenerationRequest = {
          systemInstruction: supportSystemInstruction(user.role, context),
          contents: buildContents(conversation.messages, message),
        };

        for await (const piece of this.streamText(request, signal)) {
          if (signal?.aborted) return;
          reply += piece;
          yield { type: "chunk", text: piece };
        }
      } catch (error) {
        if (signal?.aborted) return;
        logger.error(
          `Support chat generation failed: ${
            error instanceof Error
              ? (error.stack ?? error.message)
              : String(error)
          }`,
        );
        throw new ApiError(
          502,
          "The assistant is unavailable right now. Please try again.",
        );
      }

      if (signal?.aborted) return;

      const content = reply.trim().slice(0, MAX_REPLY_CHARS);
      if (!content) {
        throw new ApiError(
          502,
          "The assistant returned an empty reply. Please try again.",
        );
      }

      // Both turns are stored together, only after a full reply, so history never has orphans.
      const saved = await this.repository.appendMessages(
        user.userId,
        conversationId,
        [
          { role: "user", content: message },
          { role: "assistant", content },
        ],
        conversation.messages.length === 0 ? makeTitle(message) : undefined,
      );
      if (!saved) throw new ApiError(404, "Conversation not found.");

      completed = true;
      yield {
        type: "done",
        conversationId,
        title: saved.title,
        message: saved.messages[saved.messages.length - 1],
      };
    } finally {
      if (!completed && created) {
        await this.repository
          .deleteOwned(user.userId, conversationId)
          .catch(() => undefined);
      }
    }
  }

  private async getContext(user: ChatUser): Promise<SupportContext | null> {
    const key = `jp:support:ctx:${user.role}:${user.userId}`;
    try {
      const hit = await this.cache.get<SupportContext>(key);
      if (hit) return hit;

      const fresh =
        user.role === "worker"
          ? await this.contextRepository.getWorkerContext(user.userId)
          : await this.contextRepository.getEmployerContext(user.userId);
      await this.cache.set(key, fresh, CONTEXT_TTL_SECONDS);
      return fresh;
    } catch (error) {
      logger.warn(
        `Support chat context unavailable: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }
}

export const supportChatService = new SupportChatService();
export default supportChatService;
