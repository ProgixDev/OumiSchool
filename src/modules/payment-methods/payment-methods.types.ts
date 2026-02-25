import { z } from "zod";

export const CreatePaymentMethodSchema = z.object({
  type: z.enum(["card", "paypal", "bank"]),
  last4: z.string().length(4).optional(),
  expiryDate: z
    .string()
    .regex(/^\d{2}\/\d{2}$/, "format MM/YY")
    .optional(),
  isDefault: z.boolean().default(false),
});

export type CreatePaymentMethodInput = z.infer<
  typeof CreatePaymentMethodSchema
>;
