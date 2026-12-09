import { Schema, model } from "mongoose";
import type {
  ISupportConversation,
  ISupportMessage,
} from "./supportChat.interface.js";

export const DEFAULT_CONVERSATION_TITLE = "New conversation";

// Conversations are removed 90 days after their last activity.
const RETENTION_SECONDS = 60 * 60 * 24 * 90;

const messageSchema = new Schema<ISupportMessage>(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, trim: true, maxlength: 8000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const supportConversationSchema = new Schema<ISupportConversation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userRole: { type: String, enum: ["worker", "employer"], required: true },
    title: {
      type: String,
      trim: true,
      maxlength: 80,
      default: DEFAULT_CONVERSATION_TITLE,
    },
    messages: { type: [messageSchema], default: [] },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false },
);

supportConversationSchema.index({ userId: 1, lastMessageAt: -1 });
supportConversationSchema.index(
  { lastMessageAt: 1 },
  { expireAfterSeconds: RETENTION_SECONDS },
);

export const SupportConversationModel = model<ISupportConversation>(
  "SupportConversation",
  supportConversationSchema,
);

export default SupportConversationModel;
