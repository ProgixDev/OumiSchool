import { z } from "zod";

export const PayoutStatus = {
  RECORDED: "RECORDED",
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  PAID: "PAID",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
} as const;
export type PayoutStatus = (typeof PayoutStatus)[keyof typeof PayoutStatus];

export const PayoutProvider = {
  STRIPE: "stripe",
  PAYPAL: "paypal",
  MANUAL: "manual",
} as const;
export type PayoutProvider =
  (typeof PayoutProvider)[keyof typeof PayoutProvider];

export const PayoutMethodType = {
  STRIPE_CONNECT: "stripe_connect",
  PAYPAL: "paypal",
} as const;
export type PayoutMethodType =
  (typeof PayoutMethodType)[keyof typeof PayoutMethodType];

export const RequestPayoutSchema = z.object({
  methodId: z.string().uuid(),
});
export type RequestPayoutInput = z.infer<typeof RequestPayoutSchema>;

export const ListPayoutsQuerySchema = z.object({
  status: z.string().optional(),
  tutorId: z.string().uuid().optional(),
});
export type ListPayoutsQuery = z.infer<typeof ListPayoutsQuerySchema>;

export interface PayoutBalance {
  available: number; // cents
  pending: number; // cents, currently locked in PENDING/PROCESSING payouts
  minThreshold: number;
  holdDays: number;
  paypalEnabled: boolean;
}

export function isPaypalEnabled(): boolean {
  return process.env.PAYPAL_PAYOUTS_ENABLED !== "false";
}
