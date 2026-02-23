import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./tutors.controller";
import * as lessonsController from "../lessons/lessons.controller";
import { AvailabilitySlotSchema, ListTutorsQuerySchema, UpdateTutorProfileSchema } from "./tutors.types";

const router = Router();

router.get("/", validate(ListTutorsQuerySchema, "query"), asyncHandler(controller.listTutors));
router.get("/:id/availability", asyncHandler(controller.getTutorAvailability));
router.get("/:id/lessons", asyncHandler(lessonsController.getTutorLessonsGrouped));
router.get("/:id", asyncHandler(controller.getTutor));

router.use(authenticate);
router.get("/me/students", requireRole(UserRole.TUTOR), asyncHandler(controller.listMyStudents));
router.get("/me/sessions", requireRole(UserRole.TUTOR), asyncHandler(controller.listMySessions));
router.get("/me/earnings", requireRole(UserRole.TUTOR), asyncHandler(controller.getEarnings));
router.put("/me", requireRole(UserRole.TUTOR), validate(UpdateTutorProfileSchema), asyncHandler(controller.updateMe));
router.post("/me/availability", requireRole(UserRole.TUTOR), validate(AvailabilitySlotSchema), asyncHandler(controller.addAvailability));
router.put("/me/availability/:id", requireRole(UserRole.TUTOR), validate(AvailabilitySlotSchema), asyncHandler(controller.updateAvailability));
router.delete("/me/availability/:id", requireRole(UserRole.TUTOR), asyncHandler(controller.removeAvailability));

export default router;
