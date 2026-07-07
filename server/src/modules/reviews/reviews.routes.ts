import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./reviews.controller";
import { CreateReviewSchema } from "./reviews.types";

const router = Router();

// Public: list reviews for a tutor (mounted at /tutors/:tutorId/reviews via tutors router)
router.get(
  "/tutors/:tutorId/reviews",
  asyncHandler(controller.listTutorReviews),
);

// Authenticated: parents submit reviews
router.post(
  "/reviews",
  authenticate,
  requireRole(UserRole.PARENT),
  validate(CreateReviewSchema),
  asyncHandler(controller.createReview),
);

export default router;
