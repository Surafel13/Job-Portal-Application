import { z } from "zod";

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID.");

export const MAX_SUPPORT_MESSAGE_LENGTH = 2000;

export const supportConversationIdParamSchema = z
  .object({ id: objectIdSchema })
  .strict();

export const supportChatMessageSchema = z
  .object({
    conversationId: objectIdSchema.optional(),
    message: z
      .string()
      .trim()
      .min(1, "Message cannot be empty.")
      .max(
        MAX_SUPPORT_MESSAGE_LENGTH,
        `Message must not exceed ${MAX_SUPPORT_MESSAGE_LENGTH} characters.`,
      ),
  })
  .strict();

export type SupportChatMessageInput = z.infer<typeof supportChatMessageSchema>;
