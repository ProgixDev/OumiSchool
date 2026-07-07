import { z } from "zod";

export const CreateCalendarEventSchema = z.object({
  childId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime().optional(),
  allDay: z.boolean().default(false),
  color: z.string().optional(),
  type: z.enum(["event", "self_directed"]).default("event"),
  subjectId: z.string().uuid().optional(),
  lessonId: z.string().uuid().optional(),
  resourceIds: z.array(z.string().uuid()).optional().default([]),
});

export const UpdateCalendarEventSchema =
  CreateCalendarEventSchema.partial().extend({
    completed: z.boolean().optional(),
    lessonId: z.string().uuid().nullable().optional(),
    resourceIds: z.array(z.string().uuid()).optional(),
  });

export const CalendarEventsQuerySchema = z.object({
  childId: z.string().uuid().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type CreateCalendarEventInput = z.infer<
  typeof CreateCalendarEventSchema
>;
export type UpdateCalendarEventInput = z.infer<
  typeof UpdateCalendarEventSchema
>;
export type CalendarEventsQuery = z.infer<typeof CalendarEventsQuerySchema>;
