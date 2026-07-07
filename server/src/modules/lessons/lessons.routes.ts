import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./lessons.controller";
import {
  CreateLessonSchema,
  CreateLessonSeriesSchema,
  ListLessonsQuerySchema,
  ListSeriesQuerySchema,
  UpdateLessonSchema,
  UpdateLessonSeriesSchema,
} from "./lessons.types";

// ─── /lesson-series router ────────────────────────────────────────────────────

export const seriesRouter = Router();

seriesRouter.get(
  "/",
  validate(ListSeriesQuerySchema, "query"),
  asyncHandler(controller.listSeries),
);
seriesRouter.get("/:id", asyncHandler(controller.getSeries));

seriesRouter.post(
  "/",
  authenticate,
  requireRole(UserRole.TUTOR, UserRole.ADMIN),
  validate(CreateLessonSeriesSchema),
  asyncHandler(controller.createSeries),
);
seriesRouter.put(
  "/:id",
  authenticate,
  requireRole(UserRole.TUTOR, UserRole.ADMIN),
  validate(UpdateLessonSeriesSchema),
  asyncHandler(controller.updateSeries),
);
seriesRouter.delete(
  "/:id",
  authenticate,
  requireRole(UserRole.TUTOR, UserRole.ADMIN),
  asyncHandler(controller.deleteSeries),
);

// ─── /lessons router ──────────────────────────────────────────────────────────

export const lessonsRouter = Router();

lessonsRouter.get(
  "/my",
  authenticate,
  requireRole(UserRole.PARENT, UserRole.TUTOR, UserRole.ADMIN),
  asyncHandler(controller.getMyLessons),
);

lessonsRouter.get(
  "/",
  validate(ListLessonsQuerySchema, "query"),
  asyncHandler(controller.listLessons),
);
lessonsRouter.get("/:id", asyncHandler(controller.getLesson));
lessonsRouter.get(
  "/:id/usage",
  authenticate,
  asyncHandler(controller.getLessonUsage),
);

lessonsRouter.post(
  "/",
  authenticate,
  requireRole(UserRole.PARENT, UserRole.TUTOR, UserRole.ADMIN),
  validate(CreateLessonSchema),
  asyncHandler(controller.createLesson),
);
lessonsRouter.put(
  "/:id",
  authenticate,
  requireRole(UserRole.PARENT, UserRole.TUTOR, UserRole.ADMIN),
  validate(UpdateLessonSchema),
  asyncHandler(controller.updateLesson),
);
lessonsRouter.delete(
  "/:id",
  authenticate,
  requireRole(UserRole.PARENT, UserRole.TUTOR, UserRole.ADMIN),
  asyncHandler(controller.deleteLesson),
);
