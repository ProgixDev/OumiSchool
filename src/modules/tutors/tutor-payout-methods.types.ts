import { z } from "zod";

export const CreateTutorPayoutMethodSchema = z.object({
  type: z.enum(["bank_transfer", "paypal", "mobile_money"]),
  label: z.string().min(1).max(100),
  accountDetails: z.record(z.unknown()).optional(),
  isDefault: z.boolean().default(false),
});

export type CreateTutorPayoutMethodInput = z.infer<
  typeof CreateTutorPayoutMethodSchema
>;
