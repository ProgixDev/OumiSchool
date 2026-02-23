import { z } from "zod";

export const CreateReviewSchema = z.object({
  tutorId: z.string().uuid(),
  childId: z.string().uuid(),
  sessionId: z.string().uuid().optional(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
});

export type CreateReviewInput = z.infer<typeof CreateReviewSchema>;
