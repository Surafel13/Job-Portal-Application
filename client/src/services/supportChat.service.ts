import { ApiClientError, request } from "../lib/api";
import { postSse } from "../lib/streamRequest";
import type {
  SupportChatDone,
  SupportConversation,
  SupportConversationSummary,
} from "../types/supportChat";

export const supportChatService = {
  suggestions: () => request<string[]>("get", "/support-chat/suggestions"),

  list: () =>
    request<SupportConversationSummary[]>("get", "/support-chat/conversations"),

  get: (id: string) =>
    request<SupportConversation>("get", `/support-chat/conversations/${id}`),

  clear: (id: string) =>
    request<SupportConversation>(
      "patch",
      `/support-chat/conversations/${id}/clear`,
    ),

  remove: (id: string) =>
    request<undefined>("delete", `/support-chat/conversations/${id}`),

  stream: async (
    payload: { conversationId?: string; message: string },
    handlers: {
      signal?: AbortSignal;
      onMeta?: (conversationId: string) => void;
      onChunk: (text: string) => void;
    },
  ): Promise<SupportChatDone> => {
    const state: { result?: SupportChatDone; failure?: ApiClientError } = {};

    await postSse("/support-chat/chat/stream", payload, {
      signal: handlers.signal,
      onEvent: (event, data) => {
        if (event === "meta") {
          handlers.onMeta?.((data as { conversationId: string }).conversationId);
        } else if (event === "chunk") {
          handlers.onChunk((data as { text: string }).text);
        } else if (event === "done") {
          state.result = data as SupportChatDone;
        } else if (event === "error") {
          const err = data as { message?: string; statusCode?: number };
          state.failure = new ApiClientError(
            err.message ?? "The assistant could not reply.",
            err.statusCode ?? 500,
          );
        }
      },
    });

    if (state.failure) throw state.failure;
    if (!state.result) {
      throw new ApiClientError(
        "The reply ended unexpectedly. Please try again.",
        502,
      );
    }
    return state.result;
  },
};
