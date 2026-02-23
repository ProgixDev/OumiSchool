import { Prisma } from "@prisma/client";
import { z } from "zod";

export const UpdateCommissionSchema = z.object({
  commissionPct: z.number().min(0).max(1),
});

export const UpdateResourceStatusSchema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});

export type TutorAdminListRecord = Prisma.TutorGetPayload<{
  include: {
    user: true;
  };
}>;

export type ParentAdminListRecord = Prisma.ParentGetPayload<{
  include: {
    user: true;
    children: true;
    subscription: true;
  };
}>;

export type ChildAdminListRecord = Prisma.ChildGetPayload<{
  include: {
    parent: {
      include: {
        user: true;
      };
    };
  };
}>;
