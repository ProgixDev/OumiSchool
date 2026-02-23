import { z } from "zod";

// ─── Lesson Series ────────────────────────────────────────────────────────────

export const CreateLessonSeriesSchema = z.object({
  subjectId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
});

export const UpdateLessonSeriesSchema = CreateLessonSeriesSchema.partial();

// ─── Lessons ─────────────────────────────────────────────────────────────────

const LessonMaterialSchema = z.object({
  title: z.string().min(1),
  soldSeparately: z.boolean().default(false),
  resourceId: z.string().uuid().optional(),
});

export const CreateLessonSchema = z.object({
  subjectId: z.string().uuid(),
  seriesId: z.string().uuid().optional(),
  title: z.string().min(1),
  description: z.string().optional(),
  duration: z.string().optional(),
  orderInSeries: z.number().int().nonnegative().optional(),
  materials: z.array(LessonMaterialSchema).optional(),
});

export const UpdateLessonSchema = CreateLessonSchema.partial();

export const ListLessonsQuerySchema = z.object({
  tutorId: z.string().uuid().optional(),
  seriesId: z.string().uuid().optional(),
  subjectId: z.string().uuid().optional(),
});

export const ListSeriesQuerySchema = z.object({
  tutorId: z.string().uuid().optional(),
  subjectId: z.string().uuid().optional(),
});

export type CreateLessonSeriesInput = z.infer<typeof CreateLessonSeriesSchema>;
export type UpdateLessonSeriesInput = z.infer<typeof UpdateLessonSeriesSchema>;
export type CreateLessonInput = z.infer<typeof CreateLessonSchema>;
export type UpdateLessonInput = z.infer<typeof UpdateLessonSchema>;
export type ListLessonsQuery = z.infer<typeof ListLessonsQuerySchema>;
export type ListSeriesQuery = z.infer<typeof ListSeriesQuerySchema>;
