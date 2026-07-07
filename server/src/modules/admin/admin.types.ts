import { Prisma } from "@prisma/client";
import { z } from "zod";

export const UpdateCommissionSchema = z.object({
  commissionPct: z.number().min(0).max(1),
});

export const UpdateResourceStatusSchema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});

export const CreatePlanSchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  price: z.number().min(0, "Le prix doit être positif"),
  description: z.string().optional(),
  features: z.array(z.string()),
  maxChildren: z.number().nullable(),
  includesFreeResources: z.boolean().default(false),
  includesPaidResources: z.boolean().default(false),
  maxResourceDownloads: z.number().int().min(0).default(0),
  hasPrioritySupport: z.boolean().default(false),
  hasAdvancedAnalytics: z.boolean().default(false),
});

export const UpdatePlanSchema = CreatePlanSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export type CreatePlanInput = z.infer<typeof CreatePlanSchema>;
export type UpdatePlanInput = z.infer<typeof UpdatePlanSchema>;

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
