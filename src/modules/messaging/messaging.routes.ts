import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import * as controller from "./messaging.controller";
import { CreateConversationSchema, SendMessageSchema } from "./messaging.types";

// ─── Conversations router  (mounted at /conversations) ────────────────────────
const conversationsRouter = Router();
conversationsRouter.use(authenticate);
conversationsRouter.get(
  "/unread-count",
  asyncHandler(controller.getUnreadCount),
);
conversationsRouter.get("/contacts", asyncHandler(controller.listContacts));
conversationsRouter.get("/", asyncHandler(controller.listConversations));
conversationsRouter.post(
  "/",
  validate(CreateConversationSchema),
  asyncHandler(controller.createConversation),
);
conversationsRouter.get("/:id", asyncHandler(controller.getConversation));
conversationsRouter.put(
  "/:id/mark-read",
  asyncHandler(controller.markConversationRead),
);
conversationsRouter.get("/:id/messages", asyncHandler(controller.listMessages));

// ─── Messages router  (mounted at /messages) ──────────────────────────────────
const messagesRouter = Router();
messagesRouter.use(authenticate);
messagesRouter.post(
  "/",
  validate(SendMessageSchema),
  asyncHandler(controller.sendMessage),
);
messagesRouter.post("/:id/read", asyncHandler(controller.markRead));

export { conversationsRouter, messagesRouter };
