import { Schema, model } from "mongoose";

const schema = new Schema(
  {
    jobId: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
      index: true,
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Employer",
      required: true,
      index: true,
    },
    title: String,
    companyName: String,
    latest: { type: Boolean, default: true },
    status: {
      type: String,
      default: "analyzing",
      enum: [
        "analyzing",
        "pending_review",
        "analysis_failed",
        "approved",
        "rejected",
        "changes_requested",
      ],
    },
    ai: {
      riskScore: Number,
      riskLevel: String,
      recommendedAction: String,
      explanation: String,
      issues: [{ _id: false, category: String, detail: String }],
    },
    audit: [
      {
        _id: false,
        action: String,
        adminId: { type: Schema.Types.ObjectId, ref: "User" },
        reason: String,
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);
schema.index({ latest: 1, status: 1, createdAt: -1 });

export default model<any>("Moderation", schema);
