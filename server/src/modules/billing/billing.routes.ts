import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./billing.controller";
import { CheckoutSchema } from "./billing.types";

const router = Router();
router.use(authenticate, requireRole(UserRole.PARENT));
router.post(
  "/checkout",
  validate(CheckoutSchema),
  asyncHandler(controller.checkout),
);
router.get("/me", asyncHandler(controller.listPayments));

export default router;
