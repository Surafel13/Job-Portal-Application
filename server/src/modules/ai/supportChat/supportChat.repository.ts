import { Types } from "mongoose";
import SupportConversationModel, {
  DEFAULT_CONVERSATION_TITLE,
} from "./supportChat.model.js";
import type {
  ISupportConversation,
  ISupportConversationSummary,
  ISupportMessage,
  SupportChatRole,
} from "./supportChat.interface.js";

const isObjectId = (value: string) => Types.ObjectId.isValid(value);

export class SupportChatRepository {
  async create(data: {
    userId: string;
    userRole: SupportChatRole;
    title?: string;
  }): Promise<ISupportConversation> {
    const doc = await SupportConversationModel.create({
      userId: new Types.ObjectId(data.userId),
      userRole: data.userRole,
      title: data.title ?? DEFAULT_CONVERSATION_TITLE,
      messages: [],
      lastMessageAt: new Date(),
    });
    return doc.toObject() as ISupportConversation;
  }

  /** Ownership is enforced in the query itself: someone else's id simply isn't found. */
  async findOwned(
    userId: string,
    conversationId: string,
  ): Promise<ISupportConversation | null> {
    if (!isObjectId(conversationId)) return null;
    return SupportConversationModel.findOne({
      _id: conversationId,
      userId: new Types.ObjectId(userId),
    })
      .lean<ISupportConversation>()
      .exec();
  }

  async listByUser(
    userId: string,
    limit = 30,
  ): Promise<ISupportConversationSummary[]> {
    return SupportConversationModel.aggregate<ISupportConversationSummary>([
      {
        $match: {
          userId: new Types.ObjectId(userId),
          "messages.0": { $exists: true },
        },
      },
      { $sort: { lastMessageAt: -1 } },
      { $limit: limit },
      {
        $project: {
          title: 1,
          lastMessageAt: 1,
          messageCount: { $size: "$messages" },
          preview: {
            $substrCP: [
              { $ifNull: [{ $arrayElemAt: ["$messages.content", -1] }, ""] },
              0,
              100,
            ],
          },
        },
      },
    ]).exec();
  }

  async appendMessages(
    userId: string,
    conversationId: string,
    messages: Pick<ISupportMessage, "role" | "content">[],
    title?: string,
  ): Promise<ISupportConversation | null> {
    if (!isObjectId(conversationId)) return null;
    const now = new Date();
    return SupportConversationModel.findOneAndUpdate(
      { _id: conversationId, userId: new Types.ObjectId(userId) },
      {
        $push: {
          messages: {
            $each: messages.map((m) => ({ ...m, createdAt: now })),
          },
        },
        $set: { lastMessageAt: now, ...(title ? { title } : {}) },
      },
      { new: true, runValidators: true },
    )
      .lean<ISupportConversation>()
      .exec();
  }

  async clearMessages(
    userId: string,
    conversationId: string,
  ): Promise<ISupportConversation | null> {
    if (!isObjectId(conversationId)) return null;
    return SupportConversationModel.findOneAndUpdate(
      { _id: conversationId, userId: new Types.ObjectId(userId) },
      {
        $set: {
          messages: [],
          title: DEFAULT_CONVERSATION_TITLE,
          lastMessageAt: new Date(),
        },
      },
      { new: true },
    )
      .lean<ISupportConversation>()
      .exec();
  }

  async deleteOwned(userId: string, conversationId: string): Promise<boolean> {
    if (!isObjectId(conversationId)) return false;
    const result = await SupportConversationModel.deleteOne({
      _id: conversationId,
      userId: new Types.ObjectId(userId),
    }).exec();
    return result.deletedCount === 1;
  }

  /** Keeps only the `keep` most recently active conversations for a user. */
  async pruneOldest(userId: string, keep: number): Promise<void> {
    const stale = await SupportConversationModel.find({
      userId: new Types.ObjectId(userId),
    })
      .sort({ lastMessageAt: -1 })
      .skip(keep)
      .select("_id")
      .lean<Array<{ _id: Types.ObjectId }>>()
      .exec();

    if (stale.length === 0) return;
    await SupportConversationModel.deleteMany({
      _id: { $in: stale.map((c) => c._id) },
    }).exec();
  }
}

export const supportChatRepository = new SupportChatRepository();
export default supportChatRepository;
