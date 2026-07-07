import { Prisma } from "@prisma/client";
import { z } from "zod";

export const CheckoutSchema = z.object({
  invoiceId: z.string().uuid(),
  method: z.string().optional(),
  reference: z.string().optional(),
});

export type CheckoutInput = z.infer<typeof CheckoutSchema>;

export type PaymentRecord = Prisma.PaymentGetPayload<{
  include: {
    invoice: {
      include: {
        subscription: {
          include: {
            plan: true;
          };
        };
      };
    };
  };
}>;
