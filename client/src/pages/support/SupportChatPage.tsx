import {
  Eraser,
  History,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { SupportMarkdown } from "../../components/support/SupportMarkdown";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/States";
import { useSupportChat, type ChatTurn } from "../../hooks/useSupportChat";
import { cn } from "../../lib/cn";
import { timeAgo } from "../../lib/format";
import { useAuthStore } from "../../store/authStore";

const MAX_LENGTH = 2000;

export function SupportChatPage() {
  const role = useAuthStore((s) => s.user?.role);
  const firstName = useAuthStore((s) => s.user?.fullName?.split(" ")[0]);
  const chat = useSupportChat();
  const [input, setInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isEmployer = role === "employer";
  const conversations = chat.conversations.data ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({
      behavior: chat.streaming ? "auto" : "smooth",
      block: "end",
    });
  }, [chat.turns, chat.streaming]);

  const submit = (text: string) => {
    const value = text.trim();
    if (!value || chat.streaming) return;
    void chat.send(value);
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(input);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit(input);
    }
  };

  const confirmClear = () => {
    if (window.confirm("Clear all messages in this conversation?")) void chat.clear();
  };

  const confirmDelete = (id: string) => {
    if (window.confirm("Delete this conversation permanently?")) void chat.remove(id);
  };

  return (
    <div className="relative flex h-[calc(100vh-8.5rem)] min-h-[550px] overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line">
      {/* History sidebar */}
      <aside
        className={cn(
          "absolute inset-y-0 left-0 z-20 flex w-72 flex-col border-r border-line bg-white transition-transform md:static md:translate-x-0 md:bg-surface/30",
          historyOpen ? "translate-x-0 shadow-xl" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between border-b border-line p-4">
          <h2 className="text-sm font-extrabold text-ink">History</h2>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              onClick={() => {
                chat.newChat();
                setHistoryOpen(false);
              }}
              className="h-8 gap-1 px-3 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> New
            </Button>
            <button
              type="button"
              aria-label="Close history"
              className="rounded-full p-1.5 text-muted hover:bg-surface md:hidden"
              onClick={() => setHistoryOpen(false)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin">
          {chat.conversations.isLoading ? (
            <Spinner label="Loading" />
          ) : conversations.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted">
              Your past conversations will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-line/60">
              {conversations.map((c) => (
                <li key={c._id} className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      void chat.select(c._id);
                      setHistoryOpen(false);
                    }}
                    className={cn(
                      "block w-full px-4 py-3 pr-10 text-left transition-colors hover:bg-white",
                      c._id === chat.activeId && "bg-white ring-1 ring-inset ring-brand-100",
                    )}
                  >
                    <p className="truncate text-sm font-bold text-ink">{c.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">{c.preview}</p>
                    <p className="mt-1 text-[11px] font-medium text-muted/80">
                      {timeAgo(c.lastMessageAt)}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${c.title}`}
                    onClick={() => confirmDelete(c._id)}
                    className="absolute right-2 top-3 rounded-full p-1.5 text-muted opacity-0 transition hover:bg-rose-50 hover:text-rose-600 focus:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      {historyOpen ? (
        <button
          type="button"
          aria-label="Close history"
          className="absolute inset-0 z-10 bg-ink/30 md:hidden"
          onClick={() => setHistoryOpen(false)}
        />
      ) : null}

      {/* Chat pane */}
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open history"
              className="rounded-full p-2 text-muted hover:bg-surface md:hidden"
              onClick={() => setHistoryOpen(true)}
            >
              <History className="h-5 w-5" />
            </button>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold text-ink">JobVerse Assistant</h1>
              <p className="truncate text-xs text-muted">
                {isEmployer
                  ? "Hiring, job posts and applicant management"
                  : "Job search, applications and career advice"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" size="sm" onClick={chat.newChat} className="gap-1.5">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New chat</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={confirmClear}
              disabled={chat.turns.length === 0 || chat.streaming}
              className="gap-1.5"
              aria-label="Clear conversation"
            >
              <Eraser className="h-4 w-4" />
              <span className="hidden sm:inline">Clear</span>
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto bg-gradient-to-b from-surface/20 to-white p-4 scrollbar-thin sm:p-6">
          {chat.loadingConversation ? (
            <Spinner label="Loading conversation" />
          ) : chat.turns.length === 0 ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
              <div className="grid h-16 w-16 place-items-center rounded-3xl bg-brand-50 text-brand-600 shadow-inner">
                <MessageSquare className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-xl font-extrabold text-ink">
                Hi{firstName ? ` ${firstName}` : ""}, how can I help?
              </h2>
              <p className="mt-1 max-w-md text-sm text-muted">
                Ask me anything about JobVerse
                {isEmployer ? " hiring" : " job hunting"}. I can see a summary of your own account to
                give tailored answers.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {chat.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => submit(s)}
                    disabled={chat.streaming}
                    className="rounded-full border border-line bg-white px-4 py-2 text-left text-xs font-semibold text-brand-700 shadow-sm transition hover:border-brand-300 hover:bg-brand-50 disabled:opacity-60"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {chat.turns.map((turn) => (
                <Bubble key={turn.id} turn={turn} onRetry={chat.retry} retryDisabled={chat.streaming} />
              ))}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {chat.error ? (
          <p
            role="alert"
            className="mx-4 mb-2 rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 sm:mx-6"
          >
            {chat.error}
          </p>
        ) : null}

        <form onSubmit={onSubmit} className="border-t border-line bg-white p-3 sm:p-4">
          <div className="mx-auto flex max-w-3xl items-end gap-3">
            <div className="relative flex-1">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                maxLength={MAX_LENGTH}
                disabled={chat.loadingConversation}
                onKeyDown={onKeyDown}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
                }}
                placeholder="Ask the assistant… (Enter to send, Shift+Enter for a new line)"
                className="max-h-32 w-full resize-none rounded-2xl bg-surface/60 px-4 py-3 pr-14 text-sm shadow-inner ring-1 ring-line transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              {input.length > MAX_LENGTH * 0.8 ? (
                <span className="absolute bottom-1.5 right-3 text-[10px] text-muted">
                  {input.length}/{MAX_LENGTH}
                </span>
              ) : null}
            </div>
            {chat.streaming ? (
              <Button
                type="button"
                variant="secondary"
                onClick={chat.stop}
                aria-label="Stop generating"
                className="h-11 w-11 shrink-0 rounded-2xl p-0"
              >
                <Square className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={!input.trim() || chat.loadingConversation}
                aria-label="Send message"
                className="h-11 w-11 shrink-0 rounded-2xl p-0 shadow-sm"
              >
                <Send className="h-4 w-4" />
              </Button>
            )}
          </div>
          <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-muted">
            AI can make mistakes. Double-check important details in the app.
          </p>
        </form>
      </section>
    </div>
  );
}

function Bubble({
  turn,
  onRetry,
  retryDisabled,
}: {
  turn: ChatTurn;
  onRetry: () => void;
  retryDisabled: boolean;
}) {
  const isUser = turn.role === "user";

  return (
    <div className={cn("flex items-end gap-3", isUser ? "justify-end" : "justify-start")}>
      {!isUser ? (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-white shadow-sm">
          <Sparkles className="h-4 w-4" />
        </span>
      ) : null}

      <div className={cn("max-w-[85%] sm:max-w-xl", isUser && "flex flex-col items-end")}>
        <div
          className={cn(
            "rounded-3xl px-5 py-3 text-sm shadow-sm",
            isUser
              ? "rounded-br-md bg-brand-600 text-white"
              : "rounded-bl-md bg-surface text-ink ring-1 ring-line/60",
            turn.failed && "opacity-70 ring-2 ring-rose-300",
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words leading-relaxed">{turn.content}</p>
          ) : turn.pending && !turn.content ? (
            <span className="flex items-center gap-1.5 py-1" aria-label="Assistant is typing">
              <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.3s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.15s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600" />
            </span>
          ) : (
            <SupportMarkdown text={turn.content} />
          )}
        </div>
        {turn.failed ? (
          <button
            type="button"
            onClick={onRetry}
            disabled={retryDisabled}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-50"
          >
            <RotateCcw className="h-3 w-3" /> Not sent. Retry
          </button>
        ) : null}
      </div>
    </div>
  );
}
