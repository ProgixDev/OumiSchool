import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import * as controller from "./notifications.controller";

const router = Router();
router.use(authenticate);
router.get("/", asyncHandler(controller.listNotifications));
router.post("/:id/read", asyncHandler(controller.markRead));
router.post("/read-all", asyncHandler(controller.markAllRead));
router.post("/:id/dismiss", asyncHandler(controller.dismissNotification));

export default router;
