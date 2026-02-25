import { z } from "zod";

export const CreateSubjectSchema = z.object({
  name: z.string().min(1),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "color must be a valid hex color e.g. #4F46E5"),
  icon: z.string().optional(),
});

export const UpdateSubjectSchema = CreateSubjectSchema.partial();

export type CreateSubjectInput = z.infer<typeof CreateSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof UpdateSubjectSchema>;
