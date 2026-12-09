import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { queryKeys } from "../lib/queryKeys";
import { isAbortError } from "../lib/streamRequest";
import { supportChatService } from "../services/supportChat.service";

export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** assistant reply is still streaming */
  pending?: boolean;
  /** user message that never got a reply (retry available) */
  failed?: boolean;
}

export function useSupportChat() {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const lastPromptRef = useRef("");

  useEffect(() => () => abortRef.current?.abort(), []);

  const conversations = useQuery({
    queryKey: queryKeys.supportConversations,
    queryFn: () => supportChatService.list().then((r) => r.data ?? []),
  });

  const suggestions = useQuery({
    queryKey: queryKeys.supportSuggestions,
    queryFn: () => supportChatService.suggestions().then((r) => r.data ?? []),
    staleTime: 5 * 60_000,
  });

  /** Cancels any in-flight reply without surfacing it as an error. */
  const detachStream = useCallback(() => {
    const controller = abortRef.current;
    abortRef.current = null;
    controller?.abort();
  }, []);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || streaming) return;

      lastPromptRef.current = message;
      setError("");

      const stamp = Date.now();
      const userTurnId = `local-user-${stamp}`;
      const botTurnId = `local-bot-${stamp}`;
      const startedNew = activeId === null;

      setTurns((prev) => [
        ...prev.filter((t) => !t.failed),
        { id: userTurnId, role: "user", content: message },
        { id: botTurnId, role: "assistant", content: "", pending: true },
      ]);

      const controller = new AbortController();
      abortRef.current = controller;
      setStreaming(true);

      try {
        const done = await supportChatService.stream(
          { conversationId: activeId ?? undefined, message },
          {
            signal: controller.signal,
            onMeta: (id) => setActiveId(id),
            onChunk: (chunk) =>
              setTurns((prev) =>
                prev.map((t) =>
                  t.id === botTurnId ? { ...t, content: t.content + chunk } : t,
                ),
              ),
          },
        );

        setActiveId(done.conversationId);
        setTurns((prev) =>
          prev.map((t) =>
            t.id === botTurnId
              ? { id: done.message._id, role: "assistant", content: done.message.content }
              : t,
          ),
        );
        void queryClient.invalidateQueries({
          queryKey: queryKeys.supportConversations,
        });
      } catch (err) {
        // Chat was reset/switched while streaming: nothing to report.
        if (abortRef.current !== controller && isAbortError(err)) return;

        setTurns((prev) =>
          prev
            .filter((t) => t.id !== botTurnId)
            .map((t) => (t.id === userTurnId ? { ...t, failed: true } : t)),
        );
        // The server discards a conversation it created for a failed first message.
        if (startedNew) setActiveId(null);
        setError(
          isAbortError(err)
            ? "Response stopped. You can retry your question."
            : err instanceof Error
              ? err.message
              : "Something went wrong. Please try again.",
        );
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setStreaming(false);
      }
    },
    [activeId, queryClient, streaming],
  );

  const retry = useCallback(() => send(lastPromptRef.current), [send]);

  const newChat = useCallback(() => {
    detachStream();
    setActiveId(null);
    setTurns([]);
    setError("");
    setStreaming(false);
  }, [detachStream]);

  const select = useCallback(async (id: string) => {
    detachStream();
    setStreaming(false);
    setError("");
    setLoadingConversation(true);
    try {
      const res = await supportChatService.get(id);
      setTurns(
        res.data.messages.map((m) => ({
          id: m._id,
          role: m.role,
          content: m.content,
        })),
      );
      setActiveId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversation.");
    } finally {
      setLoadingConversation(false);
    }
  }, [detachStream]);

  const clear = useCallback(async () => {
    detachStream();
    setStreaming(false);
    setError("");
    if (activeId) {
      try {
        await supportChatService.clear(activeId);
        void queryClient.invalidateQueries({
          queryKey: queryKeys.supportConversations,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not clear conversation.");
        return;
      }
    }
    setTurns([]);
  }, [activeId, detachStream, queryClient]);

  const remove = useCallback(
    async (id: string) => {
      try {
        await supportChatService.remove(id);
        if (id === activeId) newChat();
        void queryClient.invalidateQueries({
          queryKey: queryKeys.supportConversations,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not delete conversation.");
      }
    },
    [activeId, newChat, queryClient],
  );

  return {
    activeId,
    turns,
    streaming,
    loadingConversation,
    error,
    conversations,
    suggestions: suggestions.data ?? [],
    send,
    retry,
    stop,
    newChat,
    select,
    clear,
    remove,
  };
}
