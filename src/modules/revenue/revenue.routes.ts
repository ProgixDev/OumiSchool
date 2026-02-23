import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./revenue.controller";

const router = Router();
router.use(authenticate);
router.get("/tutor/me", requireRole(UserRole.TUTOR), asyncHandler(controller.getMyRevenue));
router.get("/tutor/me/breakdown", requireRole(UserRole.TUTOR), asyncHandler(controller.getMyRevenueBreakdown));
router.get("/admin/summary", requireRole(UserRole.ADMIN), asyncHandler(controller.getSummary));
router.get("/admin/tutors/:id", requireRole(UserRole.ADMIN), asyncHandler(controller.getTutorRevenue));
router.get("/admin/tutors/:id/breakdown", requireRole(UserRole.ADMIN), asyncHandler(controller.getTutorRevenueBreakdown));

export default router;
