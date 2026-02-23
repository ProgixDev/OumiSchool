import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/role.middleware";
import { validate } from "../../middleware/validation.middleware";
import { UserRole } from "../../shared/constants/enums";
import * as controller from "./parents.controller";
import { CreateChildSchema, UpdateChildSchema } from "./parents.types";

const router = Router();
router.use(authenticate, requireRole(UserRole.PARENT));

router.get("/me", asyncHandler(controller.getProfile));
router.put("/me", asyncHandler(controller.updateProfile));
router.get("/children", asyncHandler(controller.listChildren));
router.post("/children", validate(CreateChildSchema), asyncHandler(controller.createChild));
router.get("/children/:id", asyncHandler(controller.getChild));
router.put("/children/:id", validate(UpdateChildSchema), asyncHandler(controller.updateChild));
router.delete("/children/:id", asyncHandler(controller.deleteChild));

export default router;
