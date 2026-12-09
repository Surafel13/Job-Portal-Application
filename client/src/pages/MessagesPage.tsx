import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  Check,
  CheckCheck,
  ChevronUp,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/States";
import { entityId, useChatSocket } from "../hooks/useChatSocket";
import { cn } from "../lib/cn";
import { formatDate, formatTime, isSameDay, timeAgo, titleCase } from "../lib/format";
import { queryKeys } from "../lib/queryKeys";
import { conversationService } from "../services/conversation.service";
import { useAuthStore } from "../store/authStore";
import type { PaginationMeta } from "../types/api";
import type { Conversation, Message, User } from "../types/models";

export function MessagesPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(
    searchParams.get("conversationId"),
  );
  const [searchInput, setSearchInput] = useState("");
  const [searchFilter, setSearchFilter] = useState("");
  const [messageText, setMessageText] = useState("");
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [contactSearch, setContactSearch] = useState("");
  const [showMobileChat, setShowMobileChat] = useState(Boolean(searchParams.get("conversationId")));

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Socket connection hook
  const {
    isUserOnline,
    typingUsers,
    emitTyping,
    emitStopTyping,
    sendSocketMessage,
    markSocketRead,
  } = useChatSocket(selectedConversationId);

  // Fetch conversations
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchFilter(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Close modal on Escape key
  useEffect(() => {
    if (!isNewChatModalOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsNewChatModalOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isNewChatModalOpen]);

  const conversationsQuery = useQuery({
    queryKey: queryKeys.conversations(searchFilter ? { search: searchFilter } : {}),
    queryFn: () =>
      conversationService.list(searchFilter ? { search: searchFilter } : undefined),
    refetchInterval: 30000,
  });

  const conversationList = conversationsQuery.data?.conversations ?? [];

  // If search params have recipientId or jobId and no conversation selected, auto-create/select
  const recipientParam = searchParams.get("recipientId");
  const jobParam = searchParams.get("jobId");
  const appParam = searchParams.get("applicationId");

  const startConversationMutation = useMutation({
    mutationFn: (payload: {
      recipientId?: string;
      jobId?: string;
      applicationId?: string;
      initialMessage?: string;
    }) => conversationService.create(payload),
    onSuccess: (res) => {
      if (res.data?._id) {
        setSelectedConversationId(res.data._id);
        setShowMobileChat(true);
        void queryClient.invalidateQueries({ queryKey: queryKeys.conversationsAll });
        setIsNewChatModalOpen(false);
        // Clear query params to prevent re-triggering
        setSearchParams({ conversationId: res.data._id }, { replace: true });
      }
    },
  });

  const startConversation = startConversationMutation.mutate;
  const startedFromParamsKey = useRef<string | null>(null);

  useEffect(() => {
    if (!recipientParam && !jobParam && !appParam) {
      startedFromParamsKey.current = null;
      return;
    }
    const key = `${recipientParam ?? ""}:${jobParam ?? ""}:${appParam ?? ""}`;
    if (startedFromParamsKey.current === key) return;
    startedFromParamsKey.current = key;
    startConversation({
      recipientId: recipientParam || undefined,
      jobId: jobParam || undefined,
      applicationId: appParam || undefined,
    });
  }, [recipientParam, jobParam, appParam, startConversation]);

  // Determine active conversation
  const activeConversation: Conversation | undefined =
    conversationList.find((c) => c._id === selectedConversationId) ??
    (selectedConversationId ? undefined : conversationList[0]);

  const activeId = activeConversation?._id ?? selectedConversationId ?? null;

  // Active conversation details query (in case active is not in recent list)
  const conversationDetailQuery = useQuery({
    queryKey: queryKeys.conversation(activeId || ""),
    queryFn: () => conversationService.get(activeId!).then((r) => r.data),
    enabled: Boolean(activeId),
  });

  const currentConversation = activeConversation || conversationDetailQuery.data;

  // Messages query for active conversation
  const messagesQuery = useQuery({
    queryKey: queryKeys.conversationMessages(activeId || ""),
    queryFn: () => conversationService.messages(activeId!),
    enabled: Boolean(activeId),
  });

  const messages: Message[] = messagesQuery.data?.messages ?? [];

  // Available contacts for starting a conversation
  const contactsQuery = useQuery({
    queryKey: queryKeys.conversationContacts,
    queryFn: () => conversationService.contacts().then((r) => r.data ?? []),
    enabled: isNewChatModalOpen,
  });

  // Mark messages as read when opening conversation
  const markReadMutation = useMutation({
    mutationFn: (convId: string) => conversationService.markRead(convId),
    onMutate: (convId) => {
      queryClient.setQueryData(queryKeys.conversation(convId), (old: Conversation | undefined) =>
        old ? { ...old, unreadCount: 0 } : old,
      );
      queryClient.setQueriesData(
        { queryKey: queryKeys.conversationsAll },
        (old: { conversations: Conversation[]; meta?: PaginationMeta } | undefined) => {
          if (!old?.conversations) return old;
          return {
            ...old,
            conversations: old.conversations.map((conv) =>
              conv._id === convId ? { ...conv, unreadCount: 0 } : conv,
            ),
          };
        },
      );
    },
    onSuccess: (_data, convId) => {
      markSocketRead(convId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversationsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.unreadMessagesCount });
    },
  });

  const markRead = markReadMutation.mutate;
  const markingReadIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeId) {
      markingReadIdRef.current = null;
      return;
    }
    if ((currentConversation?.unreadCount ?? 0) <= 0) return;
    if (markingReadIdRef.current === activeId) return;
    markingReadIdRef.current = activeId;
    markRead(activeId, {
      onSettled: () => {
        if (markingReadIdRef.current === activeId) {
          markingReadIdRef.current = null;
        }
      },
    });
  }, [activeId, currentConversation?.unreadCount, markRead]);

  // Auto-scroll messages to bottom
  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    scrollToBottom("auto");
  }, [selectedConversationId]);

  useEffect(() => {
    scrollToBottom("smooth");
  }, [messages.length]);

  // Send message handler
  const sendMessageMutation = useMutation({
    mutationFn: async ({
      conversationId,
      content,
    }: {
      conversationId: string;
      content: string;
    }) => {
      emitStopTyping(conversationId);
      // Try socket first, fallback to REST
      const socketRes = await sendSocketMessage(conversationId, content);
      if (socketRes.success && socketRes.data) {
        return socketRes.data;
      }
      const restRes = await conversationService.sendMessage(conversationId, content);
      return restRes.data;
    },
    onSuccess: (newMessage) => {
      if (activeId && newMessage) {
        queryClient.setQueryData(
          queryKeys.conversationMessages(activeId),
          (old: { messages: Message[]; meta?: PaginationMeta } | undefined) => {
            if (!old) return { messages: [newMessage], meta: { page: 1, limit: 30 } };
            const exists = old.messages.some((m) => m._id === newMessage._id);
            if (exists) return old;
            return {
              ...old,
              messages: [...old.messages, newMessage],
            };
          },
        );
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversationsAll });
      setMessageText("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    },
  });

  const handleSendMessage = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed || !activeId || sendMessageMutation.isPending) return;
    sendMessageMutation.mutate({ conversationId: activeId, content: trimmed });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessageText(e.target.value);
    if (activeId) {
      emitTyping(activeId);
    }
    // Auto resize textarea
    const target = e.target;
    target.style.height = "auto";
    target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
  };

  // Resolve other participant
  const loadOlderMessages = async () => {
    if (!activeId || !messagesQuery.data?.meta?.hasNextPage) return;
    const nextPage = (messagesQuery.data.meta.page ?? 1) + 1;
    const older = await conversationService.messages(activeId, {
      page: nextPage,
      limit: messagesQuery.data.meta.limit ?? 30,
    });
    queryClient.setQueryData(
      queryKeys.conversationMessages(activeId),
      (old: { messages: Message[]; meta?: PaginationMeta } | undefined) => {
        const existing = old?.messages ?? [];
        const incoming = older.messages.filter(
          (msg) => !existing.some((current) => current._id === msg._id),
        );
        return {
          messages: [...incoming, ...existing],
          meta: older.meta,
        };
      },
    );
  };

  const otherParticipant: User | undefined =
    currentConversation?.otherParticipant ||
    currentConversation?.participants?.find((p) => entityId(p) !== currentUser?._id);

  const otherUserId = otherParticipant?._id;
  const isOtherOnline = otherUserId ? isUserOnline(otherUserId) : false;
  const isOtherTyping = otherUserId ? Boolean(typingUsers[otherUserId]) : false;

  // Filter contacts in modal
  const filteredContacts = (contactsQuery.data ?? []).filter((c) => {
    const q = contactSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      c.fullName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.context && c.context.toLowerCase().includes(q))
    );
  });

  return (
    <div className="relative flex h-[calc(100vh-8.5rem)] min-h-[560px] overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-line/90">
      {/* SIDEBAR: CONVERSATIONS LIST */}
      <aside
        className={cn(
          "flex w-full flex-col border-r border-line/80 bg-surface/35 md:w-80 lg:w-96",
          showMobileChat ? "hidden md:flex" : "flex",
        )}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between border-b border-line/80 bg-white/70 px-5 py-4 backdrop-blur-xs">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-extrabold tracking-tight text-ink">Messages</h1>
            {conversationsQuery.data?.meta?.totalItems ? (
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 ring-1 ring-brand-100">
                {conversationsQuery.data.meta.totalItems}
              </span>
            ) : null}
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setIsNewChatModalOpen(true)}
            className="h-9 gap-1.5 rounded-xl px-3.5 text-xs shadow-sm transition-transform active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" /> New Chat
          </Button>
        </div>

        {/* Search Input */}
        <div className="border-b border-line/70 px-4 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-xl bg-white py-2.5 pr-9 pl-10 text-sm text-ink shadow-xs ring-1 ring-line/90 transition-all placeholder:text-muted/80 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
            {searchInput ? (
              <button
                type="button"
                aria-label="Clear conversation search"
                onClick={() => {
                  setSearchInput("");
                  setSearchFilter("");
                }}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Conversations List */}
        <div className="scrollbar-thin flex-1 overflow-y-auto p-2.5">
          {conversationsQuery.isLoading ? (
            <div className="py-12">
              <Spinner label="Loading messages..." />
            </div>
          ) : conversationList.length === 0 ? (
            <div className="mx-2 my-6 rounded-2xl border border-line/70 bg-white/80 p-7 text-center shadow-xs">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                <MessageSquare className="h-6 w-6" />
              </div>
              <p className="mt-4 text-sm font-bold text-ink">
                {searchFilter ? "No matching chats" : "No conversations yet"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {searchFilter
                  ? "Try searching with a different name or keyword."
                  : `Connect with ${currentUser?.role === "worker" ? "employers" : "candidates"} to discuss opportunities.`}
              </p>
              {!searchFilter ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsNewChatModalOpen(true)}
                  className="mt-5 text-xs"
                >
                  Start a Conversation
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-1.5">
              {conversationList.map((conv) => {
                const participant =
                  conv.otherParticipant ||
                  conv.participants?.find((p) => entityId(p) !== currentUser?._id);
                const isOnline = participant?._id ? isUserOnline(participant._id) : false;
                const isSelected = conv._id === activeId;
                const unread = conv.unreadCount ?? 0;

                const jobTitle =
                  typeof conv.jobId === "object" && conv.jobId !== null
                    ? (conv.jobId as { title?: string }).title
                    : null;

                return (
                  <button
                    key={conv._id}
                    type="button"
                    onClick={() => {
                      setSelectedConversationId(conv._id);
                      setShowMobileChat(true);
                      setSearchParams({ conversationId: conv._id });
                    }}
                    className={cn(
                      "group relative flex w-full items-start gap-3.5 rounded-2xl p-3.5 text-left transition-all duration-150",
                      isSelected
                        ? "bg-white shadow-sm ring-1 ring-brand-200"
                        : unread > 0
                          ? "bg-brand-50/35 hover:bg-white/90"
                          : "hover:bg-white/80",
                    )}
                  >
                    {/* Active Left Indicator Accent */}
                    {isSelected ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-3.5 bottom-3.5 left-1 w-1 rounded-full bg-brand-600"
                      />
                    ) : null}

                    {/* Avatar with live status dot */}
                    <div className="relative shrink-0">
                      <Avatar
                        name={participant?.fullName}
                        src={participant?.profileImage}
                        className="h-12 w-12 shadow-xs ring-1 ring-black/5"
                      />
                      <span
                        className={cn(
                          "absolute right-0 bottom-0 h-3.5 w-3.5 rounded-full border-2 border-white transition-colors",
                          isOnline ? "bg-emerald-500" : "bg-slate-300",
                        )}
                        title={isOnline ? "Online" : "Offline"}
                      />
                    </div>

                    {/* Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p
                          className={cn(
                            "truncate text-sm",
                            unread > 0 || isSelected
                              ? "font-extrabold text-ink"
                              : "font-bold text-ink/90",
                          )}
                        >
                          {participant?.fullName ?? "User"}
                        </p>
                        <span
                          className={cn(
                            "shrink-0 text-[11px]",
                            unread > 0 ? "font-bold text-brand-700" : "font-medium text-muted",
                          )}
                        >
                          {conv.lastMessageAt ? timeAgo(conv.lastMessageAt) : ""}
                        </span>
                      </div>

                      {/* Role & Job Context */}
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="shrink-0 rounded-md bg-brand-50/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-700">
                          {participant?.role ?? "User"}
                        </span>
                        {jobTitle ? (
                          <span className="truncate text-[11px] font-medium text-muted">
                            · {jobTitle}
                          </span>
                        ) : null}
                      </div>

                      {/* Last message preview */}
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            "truncate text-xs leading-snug",
                            unread > 0 ? "font-semibold text-ink" : "text-muted",
                          )}
                        >
                          {conv.lastMessage?.text || "No messages yet"}
                        </p>
                        {unread > 0 ? (
                          <span className="grid h-5 min-w-[20px] shrink-0 place-items-center rounded-full bg-brand-600 px-1.5 text-[10px] font-bold text-white shadow-xs">
                            {unread}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* MAIN PANE: ACTIVE CONVERSATION */}
      <section
        className={cn(
          "flex flex-1 flex-col bg-white",
          !showMobileChat && "hidden md:flex",
        )}
      >
        {activeId && currentConversation ? (
          <>
            {/* Chat Top Header */}
            <header className="flex h-[76px] shrink-0 items-center justify-between border-b border-line/80 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3.5">
                {/* Mobile Back Button */}
                <button
                  type="button"
                  onClick={() => setShowMobileChat(false)}
                  className="rounded-xl p-2 text-muted transition-colors hover:bg-surface hover:text-ink md:hidden"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                {/* Avatar with Status */}
                <div className="relative shrink-0">
                  <Avatar
                    name={otherParticipant?.fullName}
                    src={otherParticipant?.profileImage}
                    className="h-11 w-11 shadow-xs ring-1 ring-black/5"
                  />
                  <span
                    className={cn(
                      "absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-white",
                      isOtherOnline ? "bg-emerald-500" : "bg-slate-300",
                    )}
                  />
                </div>

                {/* Name & Status */}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-base font-extrabold text-ink sm:text-lg">
                      {otherParticipant?.fullName ?? "Conversation"}
                    </h2>
                    {otherParticipant?.role ? (
                      <Badge tone={otherParticipant.role === "employer" ? "blue" : "violet"}>
                        {titleCase(otherParticipant.role)}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted">
                    {isOtherTyping ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-brand-600 animate-pulse">
                        Typing a message...
                      </span>
                    ) : isOtherOnline ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Active now
                      </span>
                    ) : (
                      <span>Offline</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Linked Job Info */}
              {currentConversation.jobId && typeof currentConversation.jobId === "object" ? (
                <div className="hidden shrink-0 sm:block">
                  <Link
                    to={`/jobs/${(currentConversation.jobId as { _id?: string })._id}`}
                    className="group inline-flex items-center gap-2 rounded-xl border border-line/90 bg-surface/60 px-3.5 py-2 text-xs font-semibold text-brand-700 shadow-2xs transition-all hover:border-brand-200 hover:bg-brand-50/70"
                  >
                    <Briefcase className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                    <span className="max-w-[180px] truncate lg:max-w-[230px]">
                      {(currentConversation.jobId as { title?: string }).title}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-brand-600/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>
                </div>
              ) : null}
            </header>

            {/* Messages Viewport */}
            <div className="scrollbar-thin flex-1 overflow-y-auto bg-gradient-to-b from-surface/35 via-surface/15 to-white px-4 py-6 sm:px-6 lg:px-8">
              {messagesQuery.isLoading ? (
                <div className="py-16">
                  <Spinner label="Loading conversation history..." />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                  <div className="grid h-16 w-16 place-items-center rounded-3xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                    <Sparkles className="h-7 w-7" />
                  </div>
                  <p className="mt-4 text-lg font-extrabold text-ink">Start the conversation</p>
                  <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
                    Send a message to introduce yourself, clarify role details, or coordinate next steps.
                  </p>
                </div>
              ) : (
                <div className="mx-auto max-w-4xl space-y-1.5">
                  {messagesQuery.data?.meta?.hasNextPage ? (
                    <div className="mb-4 flex justify-center">
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 rounded-full bg-white px-4 text-xs shadow-xs"
                        onClick={() => void loadOlderMessages()}
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                        Load earlier messages
                      </Button>
                    </div>
                  ) : null}

                  {messages.map((msg, index) => {
                    const senderId = entityId(msg.senderId);
                    const isMe = senderId === currentUser?._id;
                    const prevMsg = messages[index - 1];
                    const nextMsg = messages[index + 1];

                    const showDateDivider =
                      !prevMsg || !isSameDay(prevMsg.createdAt, msg.createdAt);

                    const isSameSenderAsPrev =
                      !showDateDivider &&
                      Boolean(prevMsg) &&
                      entityId(prevMsg.senderId) === senderId;

                    const isSameSenderAsNext =
                      Boolean(nextMsg) &&
                      isSameDay(msg.createdAt, nextMsg.createdAt) &&
                      entityId(nextMsg.senderId) === senderId;

                    return (
                      <div
                        key={msg._id}
                        className={cn(!isSameSenderAsPrev && index > 0 && "pt-3")}
                      >
                        {/* Date Divider */}
                        {showDateDivider ? (
                          <div className="relative my-6 flex items-center justify-center">
                            <div className="absolute inset-0 flex items-center">
                              <div className="w-full border-t border-line/70" />
                            </div>
                            <span className="relative rounded-full bg-white/95 px-4 py-1 text-[11px] font-bold tracking-wide text-muted shadow-2xs ring-1 ring-line/80 backdrop-blur-xs">
                              {formatDate(msg.createdAt)}
                            </span>
                          </div>
                        ) : null}

                        {/* Message Bubble */}
                        <div
                          className={cn(
                            "flex items-end gap-2.5",
                            isMe ? "justify-end" : "justify-start",
                          )}
                        >
                          {!isMe ? (
                            !isSameSenderAsNext ? (
                              <Avatar
                                name={otherParticipant?.fullName}
                                src={otherParticipant?.profileImage}
                                className="h-8 w-8 shrink-0 text-xs shadow-2xs ring-1 ring-black/5"
                              />
                            ) : (
                              <div className="w-8 shrink-0" aria-hidden="true" />
                            )
                          ) : null}

                          <div
                            className={cn(
                              "relative max-w-[82%] px-4 py-2.5 text-sm leading-relaxed shadow-2xs transition-colors sm:max-w-md lg:max-w-lg",
                              isMe
                                ? cn(
                                    "bg-brand-600 text-white rounded-2xl",
                                    !isSameSenderAsNext && "rounded-br-sm",
                                  )
                                : cn(
                                    "bg-white text-ink ring-1 ring-line/80 rounded-2xl",
                                    !isSameSenderAsNext && "rounded-bl-sm",
                                  ),
                            )}
                          >
                            <p className="break-words whitespace-pre-wrap">{msg.content}</p>

                            <div
                              className={cn(
                                "mt-1 flex items-center justify-end gap-1.5 text-[10px] font-medium",
                                isMe ? "text-white/75" : "text-muted",
                              )}
                            >
                              <span>{formatTime(msg.createdAt)}</span>
                              {isMe && (
                                <span>
                                  {msg.read ? (
                                    <span title="Read">
                                      <CheckCheck className="h-3.5 w-3.5 text-blue-200" />
                                    </span>
                                  ) : (
                                    <span title="Sent">
                                      <Check className="h-3 w-3 text-white/70" />
                                    </span>
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Typing Indicator Bubble */}
                  {isOtherTyping && (
                    <div className="flex items-end gap-2.5 pt-3">
                      <Avatar
                        name={otherParticipant?.fullName}
                        src={otherParticipant?.profileImage}
                        className="h-8 w-8 shrink-0 text-xs shadow-2xs ring-1 ring-black/5"
                      />
                      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm bg-white px-4 py-3.5 text-muted shadow-2xs ring-1 ring-line/80">
                        <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.3s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.15s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600" />
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Bottom Message Input Bar */}
            <div className="border-t border-line/80 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
              <form
                onSubmit={handleSendMessage}
                className="mx-auto flex max-w-4xl items-end gap-2.5 rounded-2xl border border-line/90 bg-surface/50 p-1.5 shadow-2xs transition-all focus-within:border-brand-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-500/20"
              >
                <div className="relative flex-1">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={messageText}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder="Write a message..."
                    className="max-h-32 w-full resize-none bg-transparent px-3 py-2 text-sm text-ink placeholder:text-muted/80 focus:outline-none"
                  />
                </div>
                <span className="hidden pb-2 text-[11px] font-medium text-muted/75 lg:inline">
                  Enter to send
                </span>
                <Button
                  type="submit"
                  size="md"
                  variant="primary"
                  aria-label="Send message"
                  disabled={!messageText.trim() || sendMessageMutation.isPending}
                  className="h-10 w-10 shrink-0 rounded-xl p-0 shadow-xs transition-all duration-150 active:scale-95"
                >
                  {sendMessageMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </form>
            </div>
          </>
        ) : (
          /* Desktop Empty State */
          <div className="hidden h-full flex-col items-center justify-center bg-gradient-to-b from-surface/25 to-white p-8 text-center md:flex">
            <div className="relative grid h-20 w-20 place-items-center rounded-3xl bg-brand-50 text-brand-600 shadow-sm ring-1 ring-brand-100">
              <MessageSquare className="h-9 w-9" />
            </div>
            <h2 className="mt-6 text-xl font-extrabold tracking-tight text-ink">
              Select a conversation
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
              Choose an existing chat from the sidebar or start a new conversation with a candidate or employer.
            </p>
            <Button
              className="mt-6 gap-2 rounded-xl shadow-sm"
              onClick={() => setIsNewChatModalOpen(true)}
            >
              <Plus className="h-4 w-4" /> Start New Conversation
            </Button>
          </div>
        )}
      </section>

      {/* NEW CONVERSATION MODAL */}
      {isNewChatModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-chat-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsNewChatModalOpen(false);
          }}
        >
          <div className="relative flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-line">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-line/80 px-6 py-5 sm:px-7">
              <div>
                <h3 id="new-chat-modal-title" className="text-lg font-extrabold text-ink">
                  Start New Conversation
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  Select a contact to begin chatting directly
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setIsNewChatModalOpen(false)}
                className="rounded-xl p-2 text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Search */}
            <div className="border-b border-line/80 bg-surface/30 px-6 py-3.5 sm:px-7">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  placeholder="Search contacts by name, email, or role..."
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  className="w-full rounded-xl bg-white py-2.5 pr-9 pl-10 text-sm text-ink shadow-2xs ring-1 ring-line transition-all placeholder:text-muted/80 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
                {contactSearch ? (
                  <button
                    type="button"
                    aria-label="Clear contact search"
                    onClick={() => setContactSearch("")}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-muted hover:bg-surface hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Contacts List */}
            <div className="scrollbar-thin max-h-96 flex-1 overflow-y-auto p-3 sm:px-5">
              {contactsQuery.isLoading ? (
                <div className="py-12">
                  <Spinner label="Loading contacts..." />
                </div>
              ) : filteredContacts.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted">
                  <p className="font-bold text-ink">No contacts found</p>
                  <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed">
                    {currentUser?.role === "worker"
                      ? "Apply for jobs or explore listings to connect with recruiters."
                      : "Workers who apply to your job postings will appear here."}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {filteredContacts.map((contact) => (
                    <button
                      key={contact.applicationId}
                      type="button"
                      disabled={startConversationMutation.isPending}
                      onClick={() => {
                        startConversation({
                          recipientId: contact.userId,
                          applicationId: contact.applicationId,
                        });
                      }}
                      className="group flex w-full items-center justify-between gap-4 rounded-2xl px-3.5 py-3 text-left transition-all hover:bg-surface/80 disabled:opacity-60"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <Avatar
                          name={contact.fullName}
                          src={contact.profileImage}
                          className="h-11 w-11 shrink-0 shadow-2xs ring-1 ring-black/5"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink group-hover:text-brand-700">
                            {contact.fullName}
                          </p>
                          <p className="truncate text-xs text-muted">{contact.email}</p>
                          {contact.context ? (
                            <p className="mt-0.5 truncate text-[11px] font-semibold text-brand-600">
                              {contact.context}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-2xs transition-colors group-hover:border-brand-200 group-hover:bg-brand-50 group-hover:text-brand-700">
                        {startConversationMutation.isPending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "Message"
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
