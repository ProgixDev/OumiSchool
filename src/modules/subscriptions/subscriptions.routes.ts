import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./subscriptions.controller";
import { CreateSubscriptionSchema } from "./subscriptions.types";

const router = Router();

router.get("/plans", asyncHandler(controller.listPlans));

router.use(authenticate, requireRole(UserRole.PARENT));
router.post(
  "/",
  validate(CreateSubscriptionSchema),
  asyncHandler(controller.createSubscription),
);
router.get("/me", asyncHandler(controller.getMySubscription));
router.post("/cancel", asyncHandler(controller.cancelSubscription));
router.get("/invoices/me", asyncHandler(controller.listInvoices));

export default router;
