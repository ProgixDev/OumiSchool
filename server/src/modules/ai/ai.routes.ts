import { Router } from "express";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import * as controller from "./ai.controller";
import { AIChatSchema, CreateSessionSchema } from "./ai.types";

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20, // 20 requests/min per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Too many AI requests, slow down",
    },
  },
});

const router = Router();
router.use(authenticate);

// ─── Chat endpoints ─────────────────────────────────────────────────────────
router.post(
  "/chat",
  chatLimiter,
  validate(AIChatSchema),
  asyncHandler(controller.chatHandler),
);
router.post(
  "/chat/stream",
  chatLimiter,
  validate(AIChatSchema),
  asyncHandler(controller.chatStreamHandler),
);

// ─── Session management ─────────────────────────────────────────────────────
router.post(
  "/sessions",
  validate(CreateSessionSchema),
  asyncHandler(controller.createSessionHandler),
);
router.get("/sessions", asyncHandler(controller.listSessionsHandler));
router.get("/sessions/:sessionId", asyncHandler(controller.getSessionHandler));
router.delete(
  "/sessions/:sessionId",
  asyncHandler(controller.deleteSessionHandler),
);

// ─── Config ─────────────────────────────────────────────────────────────────
router.get("/config/:role", asyncHandler(controller.getConfig));

export default router;
