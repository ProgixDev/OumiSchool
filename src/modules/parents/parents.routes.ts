import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./parents.controller";
import {
  CreateChildSchema,
  MutateChildEnrolledSubjectSchema,
  RequestDeletionSchema,
  SetChildEnrolledSubjectsSchema,
  UpdateChildSchema,
  UpdateParentProfileSchema,
} from "./parents.types";
import { uploadMiddleware } from "../../shared/utils/upload";

const router = Router();
router.use(authenticate, requireRole(UserRole.PARENT));

router.get("/me", asyncHandler(controller.getProfile));
router.put(
  "/me",
  validate(UpdateParentProfileSchema),
  asyncHandler(controller.updateProfile),
);
router.post(
  "/me/avatar",
  uploadMiddleware.single("avatar"),
  asyncHandler(controller.uploadAvatar),
);
router.post(
  "/me/deletion-request",
  validate(RequestDeletionSchema),
  asyncHandler(controller.requestDeletion),
);
router.get("/children", asyncHandler(controller.listChildren));
router.post(
  "/children",
  validate(CreateChildSchema),
  asyncHandler(controller.createChild),
);
router.get("/children/:id", asyncHandler(controller.getChild));
router.post(
  "/children/:id/avatar",
  uploadMiddleware.single("avatar"),
  asyncHandler(controller.uploadChildAvatar),
);
router.put(
  "/children/:id",
  validate(UpdateChildSchema),
  asyncHandler(controller.updateChild),
);
router.patch(
  "/children/:id/enrolled-subjects",
  validate(SetChildEnrolledSubjectsSchema),
  asyncHandler(controller.setChildEnrolledSubjects),
);
router.patch(
  "/children/:id/enrolled-subjects/add",
  validate(MutateChildEnrolledSubjectSchema),
  asyncHandler(controller.addChildEnrolledSubject),
);
router.patch(
  "/children/:id/enrolled-subjects/remove",
  validate(MutateChildEnrolledSubjectSchema),
  asyncHandler(controller.removeChildEnrolledSubject),
);
router.delete("/children/:id", asyncHandler(controller.deleteChild));
router.get("/children/:id/progress", asyncHandler(controller.getChildProgress));

router.get("/favorites", asyncHandler(controller.listFavoriteTutors));
router.post("/favorites/:tutorId", asyncHandler(controller.addFavoriteTutor));
router.delete(
  "/favorites/:tutorId",
  asyncHandler(controller.removeFavoriteTutor),
);

export default router;
