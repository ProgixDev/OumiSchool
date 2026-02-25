import { Router } from "express";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import * as controller from "./ai.controller";
import { AIChatSchema } from "./ai.types";

const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute window
  max: 20, // 20 requests/min per IP — generous for a chatbot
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

router.post(
  "/chat",
  chatLimiter,
  validate(AIChatSchema),
  asyncHandler(controller.chatHandler),
);
router.get("/config/:role", asyncHandler(controller.getConfig));

export default router;
