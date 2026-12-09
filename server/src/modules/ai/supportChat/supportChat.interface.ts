import type { Types } from "mongoose";

export type SupportChatRole = "worker" | "employer";
export type SupportMessageRole = "user" | "assistant";

export interface ISupportMessage {
  _id?: Types.ObjectId;
  role: SupportMessageRole;
  content: string;
  createdAt?: Date;
}

export interface ISupportConversation {
  _id?: Types.ObjectId;
  userId: Types.ObjectId;
  userRole: SupportChatRole;
  title: string;
  messages: ISupportMessage[];
  lastMessageAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ISupportConversationSummary {
  _id: Types.ObjectId;
  title: string;
  lastMessageAt: Date;
  messageCount: number;
  preview: string;
}

export interface WorkerSupportContext {
  role: "worker";
  fullName: string;
  profileCompletion: number;
  minimumCompletionToApply: number;
  canApplyToJobs: boolean;
  missingProfileSections: string[];
  skills: string[];
  location?: string;
  preferredJobTypes: string[];
  preferredWorkTypes: string[];
  preferredLocations: string[];
  resumeCount: number;
  savedJobsCount: number;
  totalApplications: number;
  applicationsByStatus: Record<string, number>;
  recentApplications: { jobTitle: string; status: string; appliedOn: string }[];
}

export interface EmployerSupportContext {
  role: "employer";
  fullName: string;
  companyName: string | null;
  verificationStatus: string | null;
  totalJobs: number;
  totalViews: number;
  jobsByStatus: Record<string, number>;
  totalApplications: number;
  applicationsByStatus: Record<string, number>;
  topJobsByApplications: { title: string; status: string; applications: number }[];
  recentJobs: { title: string; status: string; deadline?: string }[];
}

export type SupportContext = WorkerSupportContext | EmployerSupportContext;

export type SupportChatStreamEvent =
  | { type: "meta"; conversationId: string }
  | { type: "chunk"; text: string }
  | {
      type: "done";
      conversationId: string;
      title: string;
      message: ISupportMessage;
    };
