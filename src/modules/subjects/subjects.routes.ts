import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./subjects.controller";
import { CreateSubjectSchema, UpdateSubjectSchema } from "./subjects.types";

const router = Router();

// Public — both apps need to list subjects without auth
router.get("/", asyncHandler(controller.listSubjects));
router.get("/:id", asyncHandler(controller.getSubject));

// Admin-only writes
router.post(
  "/",
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(CreateSubjectSchema),
  asyncHandler(controller.createSubject),
);

router.put(
  "/:id",
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(UpdateSubjectSchema),
  asyncHandler(controller.updateSubject),
);

router.delete(
  "/:id",
  authenticate,
  requireRole(UserRole.ADMIN),
  asyncHandler(controller.deleteSubject),
);

export default router;
