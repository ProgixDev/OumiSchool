import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./tutors.controller";
import { uploadMiddleware } from "../../shared/utils/upload";
import * as lessonsController from "../lessons/lessons.controller";
import * as payoutMethodsController from "./tutor-payout-methods.controller";
import {
  AvailabilitySlotSchema,
  BookedSlotsQuerySchema,
  ListTutorsQuerySchema,
  MonthlyAvailabilityQuerySchema,
  UpdateTutorProfileSchema,
  WeeklyAvailabilityQuerySchema,
} from "./tutors.types";
import { CreateTutorPayoutMethodSchema } from "./tutor-payout-methods.types";

const router = Router();

router.get(
  "/",
  validate(ListTutorsQuerySchema, "query"),
  asyncHandler(controller.listTutors),
);
router.get(
  "/:id([0-9a-fA-F-]{36})/availability",
  asyncHandler(controller.getTutorAvailability),
);
router.get(
  "/:id([0-9a-fA-F-]{36})/availability/weekly",
  validate(WeeklyAvailabilityQuerySchema, "query"),
  asyncHandler(controller.getTutorAvailabilityWeekly),
);
router.get(
  "/:id([0-9a-fA-F-]{36})/availability/monthly",
  validate(MonthlyAvailabilityQuerySchema, "query"),
  asyncHandler(controller.getTutorAvailabilityMonthly),
);
router.get(
  "/:id([0-9a-fA-F-]{36})/lessons",
  asyncHandler(lessonsController.getTutorLessonsGrouped),
);
router.get("/:id([0-9a-fA-F-]{36})", asyncHandler(controller.getTutor));

router.use(authenticate);
router.get(
  "/:id([0-9a-fA-F-]{36})/booked-slots",
  validate(BookedSlotsQuerySchema, "query"),
  asyncHandler(controller.getTutorBookedSlots),
);
router.get("/me", requireRole(UserRole.TUTOR), asyncHandler(controller.getMe));
router.get(
  "/me/resources",
  requireRole(UserRole.TUTOR),
  asyncHandler(controller.listMyResources),
);
router.get(
  "/me/students",
  requireRole(UserRole.TUTOR),
  asyncHandler(controller.listMyStudents),
);
router.get(
  "/me/sessions",
  requireRole(UserRole.TUTOR),
  asyncHandler(controller.listMySessions),
);
router.get(
  "/me/earnings",
  requireRole(UserRole.TUTOR),
  asyncHandler(controller.getEarnings),
);
router.put(
  "/me",
  requireRole(UserRole.TUTOR),
  validate(UpdateTutorProfileSchema),
  asyncHandler(controller.updateMe),
);
router.post(
  "/me/avatar",
  requireRole(UserRole.TUTOR),
  uploadMiddleware.single("avatar"),
  asyncHandler(controller.uploadAvatar),
);
router.post(
  "/me/availability",
  requireRole(UserRole.TUTOR),
  validate(AvailabilitySlotSchema),
  asyncHandler(controller.addAvailability),
);
router.put(
  "/me/availability/:id",
  requireRole(UserRole.TUTOR),
  validate(AvailabilitySlotSchema),
  asyncHandler(controller.updateAvailability),
);
router.delete(
  "/me/availability/:id",
  requireRole(UserRole.TUTOR),
  asyncHandler(controller.removeAvailability),
);
router.patch(
  "/me/availability/:id/toggle",
  requireRole(UserRole.TUTOR),
  asyncHandler(controller.toggleAvailability),
);
router.get(
  "/me/availability",
  requireRole(UserRole.TUTOR),
  asyncHandler(controller.getMyAvailability),
);
router.get(
  "/me/availability/weekly",
  requireRole(UserRole.TUTOR),
  validate(WeeklyAvailabilityQuerySchema, "query"),
  asyncHandler(controller.getMyAvailabilityWeekly),
);
router.get(
  "/me/availability/monthly",
  requireRole(UserRole.TUTOR),
  validate(MonthlyAvailabilityQuerySchema, "query"),
  asyncHandler(controller.getMyAvailabilityMonthly),
);
router.get(
  "/me/payout-methods",
  requireRole(UserRole.TUTOR),
  asyncHandler(payoutMethodsController.list),
);
router.post(
  "/me/payout-methods",
  requireRole(UserRole.TUTOR),
  validate(CreateTutorPayoutMethodSchema),
  asyncHandler(payoutMethodsController.create),
);
router.delete(
  "/me/payout-methods/:id",
  requireRole(UserRole.TUTOR),
  asyncHandler(payoutMethodsController.remove),
);

// Public-safe payout methods for a given tutor (parents browsing)
router.get(
  "/:id([0-9a-fA-F-]{36})/payout-methods",
  asyncHandler(payoutMethodsController.publicList),
);

export default router;
