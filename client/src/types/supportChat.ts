export type SupportMessageRole = "user" | "assistant";

export interface SupportMessage {
  _id: string;
  role: SupportMessageRole;
  content: string;
  createdAt?: string;
}

export interface SupportConversationSummary {
  _id: string;
  title: string;
  lastMessageAt: string;
  messageCount: number;
  preview: string;
}

export interface SupportConversation {
  _id: string;
  title: string;
  lastMessageAt: string;
  messages: SupportMessage[];
}

export interface SupportChatDone {
  conversationId: string;
  title: string;
  message: SupportMessage;
}
