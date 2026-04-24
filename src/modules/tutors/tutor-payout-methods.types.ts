import { z } from "zod";

const StripeConnectSchema = z.object({
  type: z.literal("stripe_connect"),
  label: z.string().min(1).max(100),
  isDefault: z.boolean().default(false),
});

const PaypalSchema = z.object({
  type: z.literal("paypal"),
  label: z.string().min(1).max(100),
  isDefault: z.boolean().default(false),
  accountDetails: z.object({
    email: z.string().trim().email(),
  }),
});

export const CreateTutorPayoutMethodSchema = z.discriminatedUnion("type", [
  StripeConnectSchema,
  PaypalSchema,
]);

export type CreateTutorPayoutMethodInput = z.infer<
  typeof CreateTutorPayoutMethodSchema
>;
