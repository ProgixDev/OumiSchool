import { z } from "zod";

export const RecordActivitySchema = z.object({
  subjectId: z.string().uuid().optional(),
  activityType: z.enum(["lesson", "exercise", "quiz", "resource", "game"]),
  title: z.string().min(1),
  score: z.number().min(0).max(100).optional(),
  attended: z.boolean().default(true),
  recordedAt: z.string().datetime().optional(),
});

export type RecordActivityInput = z.infer<typeof RecordActivitySchema>;
