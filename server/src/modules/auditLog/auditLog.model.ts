import { Schema, model } from "mongoose";
import type { IAuditLog } from "./auditLog.interface.js";

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorName: { type: String, required: true, trim: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    resourceType: {
      type: String,
      enum: ["user", "employer", "job", "category", "report", "settings"],
      required: true,
      index: true,
    },
    resourceId: { type: Schema.Types.ObjectId },
    summary: { type: String, required: true, maxlength: 500 },
    metadata: { type: Schema.Types.Mixed },
    ip: { type: String },
  },
  // Audit entries are append-only: no updatedAt, never edited.
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });

export const AuditLogModel = model<IAuditLog>("AuditLog", auditLogSchema);

export default AuditLogModel;
