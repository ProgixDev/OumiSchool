import { Prisma } from "@prisma/client";
import { z } from "zod";

export const CreateChildSchema = z.object({
  name: z.string().min(1),
  dateOfBirth: z.string().datetime(),
  grade: z.string().min(1),
});

export const UpdateChildSchema = z.object({
  name: z.string().min(1).optional(),
  dateOfBirth: z.string().datetime().optional(),
  grade: z.string().min(1).optional(),
});

export type CreateChildInput = z.infer<typeof CreateChildSchema>;
export type UpdateChildInput = z.infer<typeof UpdateChildSchema>;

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
  };
}>;
