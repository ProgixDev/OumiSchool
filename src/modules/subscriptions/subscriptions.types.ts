import { Prisma } from "@prisma/client";
import { z } from "zod";

export const CreateSubscriptionSchema = z.object({
  planId: z.string().uuid(),
});

export type CreateSubscriptionInput = z.infer<typeof CreateSubscriptionSchema>;

export type PlanRecord = Prisma.PlanGetPayload<Record<string, never>>;

export type SubscriptionRecord = Prisma.SubscriptionGetPayload<{
  include: {
    plan: true;
    invoices: {
      include: {
        payment: true;
      };
    };
  };
}>;
