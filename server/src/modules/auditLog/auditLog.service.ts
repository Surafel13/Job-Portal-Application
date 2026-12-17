import { Types } from "mongoose";
import logger from "../../utils/logger.js";
import { escapeRegex } from "../../utils/regex.js";
import UserModel from "../user/user.model.js";
import AuditLogModel from "./auditLog.model.js";
import type { AuditResourceType, IAuditLog } from "./auditLog.interface.js";

export interface AuditEntryInput {
  actor: { userId: string; role: string };
  action: string;
  resourceType: AuditResourceType;
  resourceId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ip?: string;
}

/** Never throws: a failed audit write must not break the action that triggered it. */
export const recordAudit = async (entry: AuditEntryInput): Promise<void> => {
  try {
    const actor = await UserModel.findById(entry.actor.userId)
      .select("fullName")
      .lean<{ fullName: string }>()
      .exec();

    const doc: Omit<IAuditLog, "_id" | "createdAt"> = {
      actorId: new Types.ObjectId(entry.actor.userId),
      actorName: actor?.fullName ?? "Unknown user",
      actorRole: entry.actor.role,
      action: entry.action,
      resourceType: entry.resourceType,
      summary: entry.summary.slice(0, 500),
      ...(entry.resourceId && Types.ObjectId.isValid(entry.resourceId)
        ? { resourceId: new Types.ObjectId(entry.resourceId) }
        : {}),
      ...(entry.metadata ? { metadata: entry.metadata } : {}),
      ...(entry.ip ? { ip: entry.ip } : {}),
    };

    await AuditLogModel.create(doc);
  } catch (error) {
    logger.error(
      `Failed to write audit log (${entry.action}): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
};

export interface AuditLogFilters {
  search?: string;
  action?: string;
  resourceType?: AuditResourceType;
  actorId?: string;
  /** YYYY-MM-DD, inclusive, UTC */
  from?: string;
  /** YYYY-MM-DD, inclusive, UTC */
  to?: string;
}

const buildFilter = (filters: AuditLogFilters): Record<string, unknown> => {
  const query: Record<string, unknown> = {};

  if (filters.action) query.action = filters.action;
  if (filters.resourceType) query.resourceType = filters.resourceType;
  if (filters.actorId) query.actorId = new Types.ObjectId(filters.actorId);

  if (filters.from || filters.to) {
    query.createdAt = {
      ...(filters.from ? { $gte: new Date(`${filters.from}T00:00:00.000Z`) } : {}),
      ...(filters.to ? { $lte: new Date(`${filters.to}T23:59:59.999Z`) } : {}),
    };
  }

  if (filters.search) {
    const rx = new RegExp(escapeRegex(filters.search), "i");
    query.$or = [{ summary: rx }, { actorName: rx }, { action: rx }];
  }

  return query;
};

export const findAuditLogs = async (
  filters: AuditLogFilters,
  { skip, limit }: { skip: number; limit: number },
) => {
  const query = buildFilter(filters);
  const [items, total] = await Promise.all([
    AuditLogModel.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),
    AuditLogModel.countDocuments(query).exec(),
  ]);
  return { items, total };
};

export const listAuditActions = (): Promise<string[]> =>
  AuditLogModel.distinct("action").exec();
