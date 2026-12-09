import type { Request, Response } from "express";
import asyncHandler from "../../../utils/asyncHandler.js";
import sendResponse from "../../../utils/sendResponse.js";
import { ApiError } from "../../../utils/ApiError.js";
import logger from "../../../utils/logger.js";
import { openSse } from "../../../utils/sse.js";
import supportChatService, {
  type ChatUser,
  type SupportChatService,
} from "./supportChat.service.js";
import type { SupportChatMessageInput } from "./supportChat.validation.js";
import type { SupportChatRole } from "./supportChat.interface.js";

const toResponseConversation = (c: {
  _id?: unknown;
  title: string;
  messages: Array<{ _id?: unknown; role: string; content: string; createdAt?: Date }>;
  lastMessageAt: Date;
}) => ({
  _id: String(c._id),
  title: c.title,
  lastMessageAt: c.lastMessageAt,
  messages: c.messages.map((m) => ({
    _id: String(m._id),
    role: m.role,
    content: m.content,
    createdAt: m.createdAt,
  })),
});

export class SupportChatController {
  constructor(
    private readonly service: Pick<
      SupportChatService,
      | "listConversations"
      | "getConversation"
      | "clearConversation"
      | "deleteConversation"
      | "getSuggestions"
      | "openStream"
      | "sendMessage"
    > = supportChatService,
  ) {}

  private user(req: Request): ChatUser {
    if (!req.user) throw new ApiError(401, "Authentication required.");
    // The route is restricted to these two roles by authorizeRoles.
    return { userId: req.user.userId, role: req.user.role as SupportChatRole };
  }

  suggestions = asyncHandler(async (req: Request, res: Response) => {
    const list = await this.service.getSuggestions(this.user(req));
    sendResponse(res, 200, "Suggestions retrieved successfully.", list);
  });

  list = asyncHandler(async (req: Request, res: Response) => {
    const items = await this.service.listConversations(this.user(req).userId);
    sendResponse(
      res,
      200,
      "Conversations retrieved successfully.",
      items.map((c) => ({
        _id: String(c._id),
        title: c.title,
        lastMessageAt: c.lastMessageAt,
        messageCount: c.messageCount,
        preview: c.preview,
      })),
    );
  });

  get = asyncHandler(async (req: Request, res: Response) => {
    const conversation = await this.service.getConversation(
      this.user(req).userId,
      req.params.id as string,
    );
    sendResponse(res, 200, "Conversation retrieved successfully.", toResponseConversation(conversation));
  });

  clear = asyncHandler(async (req: Request, res: Response) => {
    const conversation = await this.service.clearConversation(
      this.user(req).userId,
      req.params.id as string,
    );
    sendResponse(res, 200, "Conversation cleared successfully.", toResponseConversation(conversation));
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    await this.service.deleteConversation(this.user(req).userId, req.params.id as string);
    sendResponse(res, 200, "Conversation deleted successfully.");
  });

  send = asyncHandler(async (req: Request, res: Response) => {
    const done = await this.service.sendMessage(
      this.user(req),
      req.body as SupportChatMessageInput,
    );
    sendResponse(res, 200, "Reply generated successfully.", {
      conversationId: done.conversationId,
      title: done.title,
      message: {
        _id: String(done.message._id),
        role: done.message.role,
        content: done.message.content,
        createdAt: done.message.createdAt,
      },
    });
  });

  stream = asyncHandler(async (req: Request, res: Response) => {
    const user = this.user(req);

    // Abort upstream work when the client goes away before we finish.
    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableFinished) controller.abort();
    });

    // May throw ApiError -> regular JSON error (headers not sent yet).
    const events = await this.service.openStream(
      user,
      req.body as SupportChatMessageInput,
      controller.signal,
    );

    if (controller.signal.aborted) {
      await events.return(undefined);
      return;
    }

    const sse = openSse(res);

    try {
      for await (const event of events) {
        if (controller.signal.aborted) break;
        if (event.type === "meta") {
          sse.send("meta", { conversationId: event.conversationId });
        } else if (event.type === "chunk") {
          sse.send("chunk", { text: event.text });
        } else {
          sse.send("done", {
            conversationId: event.conversationId,
            title: event.title,
            message: {
              _id: String(event.message._id),
              role: event.message.role,
              content: event.message.content,
              createdAt: event.message.createdAt,
            },
          });
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        if (!(error instanceof ApiError)) {
          logger.error(
            `Unexpected support chat stream error: ${
              error instanceof Error ? (error.stack ?? error.message) : String(error)
            }`,
          );
        }
        sse.send("error", {
          message:
            error instanceof ApiError
              ? error.message
              : "Something went wrong while generating the reply.",
          statusCode: error instanceof ApiError ? error.statusCode : 500,
        });
      }
    } finally {
      sse.close();
    }
  });
}

export const supportChatController = new SupportChatController();
export default supportChatController;
