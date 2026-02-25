import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import * as controller from "./performance.controller";
import { RecordActivitySchema } from "./performance.types";

const router = Router({ mergeParams: true }); // inherits :childId from parent router

router.use(authenticate);

router.get("/performance", asyncHandler(controller.getPerformance));
router.get("/recommendations", asyncHandler(controller.getRecommendations));
router.get("/activities", asyncHandler(controller.listActivities));
router.post(
  "/activities",
  validate(RecordActivitySchema),
  asyncHandler(controller.recordActivity),
);

export default router;
