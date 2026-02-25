import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./payment-methods.controller";
import { CreatePaymentMethodSchema } from "./payment-methods.types";

const router = Router();
router.use(authenticate, requireRole(UserRole.PARENT));

router.get("/", asyncHandler(controller.list));
router.post(
  "/",
  validate(CreatePaymentMethodSchema),
  asyncHandler(controller.create),
);
router.delete("/:id", asyncHandler(controller.remove));

export default router;
