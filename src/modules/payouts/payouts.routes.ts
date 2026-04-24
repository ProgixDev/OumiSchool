import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./payouts.controller";

export const tutorPayoutRouter = Router();

tutorPayoutRouter.use(authenticate, requireRole(UserRole.TUTOR));

tutorPayoutRouter.post(
  "/stripe-connect/onboarding",
  asyncHandler(controller.getStripeOnboarding),
);
tutorPayoutRouter.get(
  "/stripe-connect/status",
  asyncHandler(controller.getStripeStatus),
);
tutorPayoutRouter.get("/payouts/balance", asyncHandler(controller.getBalance));
tutorPayoutRouter.post(
  "/payouts/request",
  asyncHandler(controller.requestMyPayout),
);
tutorPayoutRouter.post(
  "/payouts/:id/cancel",
  asyncHandler(controller.cancelMyPayout),
);

export const adminPayoutRouter = Router();

adminPayoutRouter.use(authenticate, requireRole(UserRole.ADMIN));

adminPayoutRouter.get("/", asyncHandler(controller.adminList));
adminPayoutRouter.get("/:id", asyncHandler(controller.adminGetOne));
adminPayoutRouter.post("/:id/approve", asyncHandler(controller.adminApprove));
adminPayoutRouter.post("/:id/cancel", asyncHandler(controller.adminCancel));
adminPayoutRouter.post("/:id/retry", asyncHandler(controller.adminRetry));
adminPayoutRouter.post(
  "/:id/mark-paid",
  asyncHandler(controller.adminMarkPaid),
);
