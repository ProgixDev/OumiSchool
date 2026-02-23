import { Prisma } from "@prisma/client";
import { z } from "zod";

export const UpdateProfileSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  phone: z.string().min(1).optional(),
  location: z.string().min(1).optional(),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string(),
  newPassword: z.string().min(8),
});

export type UserProfile = Prisma.UserGetPayload<{
  include: {
    parent: true;
    tutor: true;
    child: true;
  };
}>;
