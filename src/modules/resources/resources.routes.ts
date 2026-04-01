import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import * as controller from "./resources.controller";
import { UpdateResourceSchema, UploadResourceSchema } from "./resources.types";
import { uploadMiddleware } from "../../shared/utils/upload";

const router = Router();

// Public routes — token-validated, no JWT required
router.get("/:id/view", asyncHandler(controller.serveResource));
// Keep legacy path for backward compatibility
router.get("/:id/html", asyncHandler(controller.serveResource));

// All routes below require authentication
router.use(authenticate);
router.get("/", asyncHandler(controller.listResources));
router.get("/:id", asyncHandler(controller.getResource));
// Multipart file upload — file + metadata fields in the same form
router.post(
  "/upload",
  uploadMiddleware.single("file"),
  asyncHandler(controller.uploadResourceFile),
);
// JSON-body registration (caller provides fileUrl from external storage)
router.post(
  "/",
  validate(UploadResourceSchema),
  asyncHandler(controller.uploadResource),
);
router.put(
  "/:id",
  validate(UpdateResourceSchema),
  asyncHandler(controller.updateResource),
);
router.delete("/:id", asyncHandler(controller.deleteResource));
router.post("/:id/view-token", asyncHandler(controller.generateViewToken));
router.post("/:id/add-to-library", asyncHandler(controller.addToLibrary));
router.get("/:id/download-secure", asyncHandler(controller.downloadSecure));
router.post("/:id/view", asyncHandler(controller.incrementView));
router.post("/:id/download", asyncHandler(controller.incrementDownload));
router.get("/:id/activity", asyncHandler(controller.getResourceActivity));
router.post("/:id/record-view", asyncHandler(controller.recordResourceView));

export default router;
