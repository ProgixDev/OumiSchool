import type { Payout, Tutor, User } from "@prisma/client";
import { stripe } from "../../../shared/utils/stripe";

const CONNECT_COUNTRY = process.env.STRIPE_CONNECT_COUNTRY ?? "FR";

export async function createConnectAccount(
  tutor: Tutor & { user: Pick<User, "email"> },
): Promise<string> {
  const account = await stripe.accounts.create({
    type: "express",
    country: CONNECT_COUNTRY,
    email: tutor.user.email,
    business_type: "individual",
    capabilities: {
      transfers: { requested: true },
      card_payments: { requested: true },
    },
    metadata: { tutorId: tutor.id },
  });
  return account.id;
}

export async function createOnboardingLink(accountId: string): Promise<string> {
  const refresh =
    process.env.STRIPE_CONNECT_REFRESH_URL ??
    "https://app.oumischool.com/stripe/connect/refresh";
  const ret =
    process.env.STRIPE_CONNECT_RETURN_URL ??
    "https://app.oumischool.com/stripe/connect/return";
  const link = await stripe.accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    refresh_url: refresh,
    return_url: ret,
  });
  return link.url;
}

export interface StripeConnectStatus {
  status: "pending" | "active" | "restricted" | "rejected";
  onboarded: boolean;
}

export async function syncAccountStatus(
  accountId: string,
): Promise<StripeConnectStatus> {
  const account = await stripe.accounts.retrieve(accountId);
  const onboarded =
    account.details_submitted === true &&
    account.charges_enabled === true &&
    account.payouts_enabled === true;
  if (onboarded) return { status: "active", onboarded: true };

  const disabledReason = account.requirements?.disabled_reason;
  if (disabledReason) {
    if (
      disabledReason.includes("rejected") ||
      disabledReason.includes("fraud") ||
      disabledReason.includes("terms_of_service")
    ) {
      return { status: "rejected", onboarded: false };
    }
    return { status: "restricted", onboarded: false };
  }
  return { status: "pending", onboarded: false };
}

export async function executeTransfer(
  payout: Payout,
  destinationAccountId: string,
): Promise<{ transferId: string; fee: number }> {
  const amountCents = Math.round(payout.amount * 100);
  const transfer = await stripe.transfers.create({
    amount: amountCents,
    currency: "eur",
    destination: destinationAccountId,
    metadata: { payoutId: payout.id, tutorId: payout.tutorId },
  });
  // Stripe Connect transfers from platform balance carry no fee in same-currency flows.
  return { transferId: transfer.id, fee: 0 };
}
