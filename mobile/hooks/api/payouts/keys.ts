export const payoutsKeys = {
  all: ["payouts"] as const,
  balance: () => [...payoutsKeys.all, "balance"] as const,
  stripeStatus: () => [...payoutsKeys.all, "stripe-status"] as const,
};
