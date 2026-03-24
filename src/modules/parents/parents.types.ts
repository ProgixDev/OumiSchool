import { Prisma } from "@prisma/client";
import { z } from "zod";

export const CreateChildSchema = z
  .object({
    name: z.string().min(1),
    dateOfBirth: z.string().datetime(),
    grade: z.string().min(1),
    email: z.string().email().optional(),
    password: z.string().min(8).optional(),
  })
  .refine((data) => (data.email == null) === (data.password == null), {
    message: "Both email and password are required to create a child account",
  });

export const UpdateChildSchema = z.object({
  name: z.string().min(1).optional(),
  dateOfBirth: z.string().datetime().optional(),
  grade: z.string().min(1).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).optional(),
});

export const UpdateParentProfileSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  phone: z.string().optional(),
  location: z.string().optional(),
  avatarUrl: z.string().optional(),
  preferredLanguage: z.string().min(2).max(10).optional(),
  timezone: z.string().min(2).max(64).optional(),
  notificationPreferences: z.record(z.unknown()).optional(),
  privacySettings: z.record(z.unknown()).optional(),
});

export const RequestDeletionSchema = z.object({
  reason: z.string().min(3).max(500).optional(),
});

export const AssignChildLessonSchema = z.object({
  lessonId: z.string().uuid(),
});

export const SetChildEnrolledSubjectsSchema = z.object({
  subjectIds: z.array(z.string().uuid()),
});

export const MutateChildEnrolledSubjectSchema = z.object({
  subjectId: z.string().uuid(),
});

export type CreateChildInput = z.infer<typeof CreateChildSchema>;
export type UpdateChildInput = z.infer<typeof UpdateChildSchema>;
export type UpdateParentProfileInput = z.infer<
  typeof UpdateParentProfileSchema
>;
export type RequestDeletionInput = z.infer<typeof RequestDeletionSchema>;
export type AssignChildLessonInput = z.infer<typeof AssignChildLessonSchema>;
export type SetChildEnrolledSubjectsInput = z.infer<
  typeof SetChildEnrolledSubjectsSchema
>;
export type MutateChildEnrolledSubjectInput = z.infer<
  typeof MutateChildEnrolledSubjectSchema
>;

export type ParentProfile = Prisma.ParentGetPayload<{
  include: {
    user: true;
    subscription: {
      include: {
        plan: true;
      };
    };
  };
}>;

export type ChildRecord = Prisma.ChildGetPayload<{
  include: {
    sessions: true;
    parent: true;
    user: true;
  };
}>;
