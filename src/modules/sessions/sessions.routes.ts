import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import * as controller from "./sessions.controller";
import {
  RequestSessionSchema,
  AddMeetingLinkSchema,
} from "./sessions.types";

const router = Router();
router.use(authenticate);

router.get("/", asyncHandler(controller.listSessions));
router.get("/:id", asyncHandler(controller.getSession));
router.post(
  "/request",
  validate(RequestSessionSchema),
  asyncHandler(controller.requestSession),
);
router.post("/:id/accept", asyncHandler(controller.acceptSession));
router.post("/:id/schedule", asyncHandler(controller.scheduleSession));
router.post("/:id/reject", asyncHandler(controller.rejectSession));
router.post("/:id/cancel", asyncHandler(controller.cancelSession));
router.post("/:id/complete", asyncHandler(controller.completeSession));
router.post(
  "/:id/meeting-link",
  validate(AddMeetingLinkSchema),
  asyncHandler(controller.addMeetingLink),
);

export default router;
