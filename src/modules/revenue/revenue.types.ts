import { Prisma } from "@prisma/client";
import { z } from "zod";

export type RevenueRecord = Prisma.RevenueGetPayload<{
  include: {
    session: true;
    tutor: {
      include: {
        user: true;
      };
    };
  };
}>;

export interface RevenueEntry {
  gross: number;
  commission: number;
  net: number;
}

export const CreatePayoutSchema = z.object({
  amount: z.number().positive(),
  method: z.string().optional(),
  reference: z.string().optional(),
  periodStart: z.string().datetime().optional(),
  periodEnd: z.string().datetime().optional(),
  paidAt: z.string().datetime().optional(),
  status: z.enum(["RECORDED", "PAID", "FAILED"]).optional(),
});

export type CreatePayoutInput = z.infer<typeof CreatePayoutSchema>;

export type PayoutRecord = Prisma.PayoutGetPayload<{
  include: {
    tutor: {
      include: {
        user: true;
      };
    };
  };
}>;
