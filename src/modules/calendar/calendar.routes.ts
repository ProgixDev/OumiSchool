import { Router } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import * as controller from "./calendar.controller";
import {
  CalendarEventsQuerySchema,
  CreateCalendarEventSchema,
  UpdateCalendarEventSchema,
} from "./calendar.types";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  validate(CalendarEventsQuerySchema, "query"),
  asyncHandler(controller.getEvents),
);
router.get("/:id", asyncHandler(controller.getEvent));
router.post(
  "/",
  validate(CreateCalendarEventSchema),
  asyncHandler(controller.createEvent),
);
router.put(
  "/:id",
  validate(UpdateCalendarEventSchema),
  asyncHandler(controller.updateEvent),
);
router.delete("/:id", asyncHandler(controller.deleteEvent));

export default router;
