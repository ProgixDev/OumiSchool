import { z } from "zod";

export const CreateSessionIntentSchema = z.object({
  sessionId: z.string().uuid(),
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
  planId: z.string(),
});
export type CreateSubscriptionIntentInput = z.infer<
  typeof CreateSubscriptionIntentSchema
>;
