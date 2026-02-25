import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import * as controller from "./users.controller";
import { ChangePasswordSchema, UpdateProfileSchema } from "./users.types";

const router = Router();

router.use(authenticate);
router.get("/me", asyncHandler(controller.getMe));
router.put(
  "/me",
  validate(UpdateProfileSchema),
  asyncHandler(controller.updateMe),
);
router.put(
  "/me/password",
  validate(ChangePasswordSchema),
  asyncHandler(controller.changePassword),
);
router.put("/me/push-token", asyncHandler(controller.savePushToken));

export default router;
