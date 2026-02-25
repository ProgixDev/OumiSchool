import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./admin.controller";
import {
  UpdateCommissionSchema,
  UpdateResourceStatusSchema,
} from "./admin.types";

const router = Router();
router.use(authenticate, requireRole(UserRole.ADMIN));

router.get("/overview", asyncHandler(controller.getOverview));

router.get("/tutors", asyncHandler(controller.listTutors));
router.get("/tutors/pending", asyncHandler(controller.listPendingTutors));
router.get("/tutors/:id", asyncHandler(controller.getTutorDetail));
router.post("/tutors/:id/approve", asyncHandler(controller.approveTutor));
router.post("/tutors/:id/reject", asyncHandler(controller.rejectTutor));
router.post("/tutors/:id/deactivate", asyncHandler(controller.deactivateTutor));

router.get("/parents", asyncHandler(controller.listParents));
router.get("/parents/:id", asyncHandler(controller.getParentDetail));
router.post("/parents/:id/activate", asyncHandler(controller.activateParent));
router.post("/parents/:id/suspend", asyncHandler(controller.suspendParent));

router.get("/students", asyncHandler(controller.listStudents));
router.post("/students", asyncHandler(controller.createAdminStudent));
router.get("/students/:id", asyncHandler(controller.getStudentDetail));
router.post(
  "/students/:id/deactivate",
  asyncHandler(controller.deactivateStudent),
);
router.post(
  "/students/:id/reactivate",
  asyncHandler(controller.reactivateStudent),
);

router.post("/tutors", asyncHandler(controller.createAdminTutor));
router.post("/parents", asyncHandler(controller.createAdminParent));
router.post(
  "/parents/:id/deactivate",
  asyncHandler(controller.deactivateParent),
);

router.get("/resources", asyncHandler(controller.listResources));
router.get("/resources/:id", asyncHandler(controller.getResourceDetail));
router.put(
  "/resources/:id/status",
  validate(UpdateResourceStatusSchema),
  asyncHandler(controller.updateResourceStatus),
);
router.post("/resources/:id/archive", asyncHandler(controller.archiveResource));

router.get("/settings/commission", asyncHandler(controller.getCommission));
router.put(
  "/settings/commission",
  validate(UpdateCommissionSchema),
  asyncHandler(controller.updateCommission),
);

export default router;
