import type { Types } from "mongoose";

export type AuditResourceType =
  | "user"
  | "employer"
  | "job"
  | "category"
  | "report"
  | "settings";

export interface IAuditLog {
  _id?: Types.ObjectId;
  actorId: Types.ObjectId;
  actorName: string;
  actorRole: string;
  action: string;
  resourceType: AuditResourceType;
  resourceId?: Types.ObjectId;
  summary: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  createdAt?: Date;
}
