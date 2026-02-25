import { z } from "zod";

export const CreateSessionIntentSchema = z.object({
  tutorId: z.string().uuid(),
  childId: z.string().uuid().optional(),
  childrenIds: z.array(z.string().uuid()).optional(),
  startTime: z.string().datetime({ offset: true }),
  endTime: z.string().datetime({ offset: true }),
  timezone: z.string().min(2).max(64).optional(),
  subjectId: z.string().uuid().optional(),
  seriesId: z.string().uuid().optional(),
  lessonId: z.string().uuid().optional(),
  mode: z.enum(["online", "presential"]).default("online"),
  type: z.enum(["individual", "group"]).default("individual"),
  recurring: z.boolean().default(false),
});
export type CreateSessionIntentInput = z.infer<
  typeof CreateSessionIntentSchema
>;

export const CreateResourceIntentSchema = z.object({
  resourceId: z.string().uuid(),
});
export type CreateResourceIntentInput = z.infer<
  typeof CreateResourceIntentSchema
>;

export const CreateSubscriptionIntentSchema = z.object({
  planId: z.string().uuid(),
});
export type CreateSubscriptionIntentInput = z.infer<
  typeof CreateSubscriptionIntentSchema
>;
