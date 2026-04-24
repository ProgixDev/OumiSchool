import type { Payout, Prisma, Revenue } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import { decryptField } from "../../shared/crypto/field-encryption";
import {
  PayoutMethodType,
  PayoutProvider,
  PayoutStatus,
  isPaypalEnabled,
  type PayoutBalance,
} from "./payouts.types";
import * as stripeConnect from "./providers/stripe-connect";
import * as paypalPayouts from "./providers/paypal-payouts";

async function getPlatformSetting() {
  const existing = await prisma.platformSetting.findFirst();
  if (existing) return existing;
  return prisma.platformSetting.create({ data: { commissionPct: 0.2 } });
}

async function requireTutor(userOrTutorId: string) {
  const byUser = await prisma.tutor.findUnique({
    where: { userId: userOrTutorId },
  });
  if (byUser) return byUser;
  const byId = await prisma.tutor.findUnique({ where: { id: userOrTutorId } });
  if (!byId) throw new NotFoundError("Tutor not found");
  return byId;
}

function holdCutoff(holdPeriodDays: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - holdPeriodDays);
  return d;
}

async function listEligibleRevenue(
  tutorId: string,
  tx: Prisma.TransactionClient = prisma,
): Promise<Revenue[]> {
  const setting = await getPlatformSetting();
  const cutoff = holdCutoff(setting.holdPeriodDays);
  return tx.revenue.findMany({
    where: {
      tutorId,
      payoutLink: null,
      OR: [
        { session: { endTime: { lte: cutoff } } },
        { sessionId: null, createdAt: { lte: cutoff } },
      ],
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function computeAvailableBalance(
  userOrTutorId: string,
): Promise<PayoutBalance> {
  const tutor = await requireTutor(userOrTutorId);
  const setting = await getPlatformSetting();
  const eligible = await listEligibleRevenue(tutor.id);
  const availableEuros = eligible.reduce((sum, r) => sum + Number(r.net), 0);

  const pendingPayouts = await prisma.payout.findMany({
    where: {
      tutorId: tutor.id,
      status: { in: [PayoutStatus.PENDING, PayoutStatus.PROCESSING] },
    },
    select: { amount: true },
  });
  const pendingEuros = pendingPayouts.reduce(
    (sum, p) => sum + Number(p.amount),
    0,
  );

  return {
    available: Math.round(availableEuros * 100),
    pending: Math.round(pendingEuros * 100),
    minThreshold: setting.minPayoutAmount,
    holdDays: setting.holdPeriodDays,
    paypalEnabled: isPaypalEnabled(),
  };
}

export async function requestPayout(
  userOrTutorId: string,
  methodId: string,
): Promise<Payout> {
  const tutor = await requireTutor(userOrTutorId);
  const method = await prisma.tutorPayoutMethod.findUnique({
    where: { id: methodId },
  });
  if (!method || method.tutorId !== tutor.id) {
    throw new NotFoundError("Payout method not found");
  }
  if (method.type === PayoutMethodType.STRIPE_CONNECT) {
    if (tutor.stripeConnectStatus !== "active") {
      throw new ValidationError(
        "Votre compte Stripe n'est pas actif. Terminez l'intégration.",
      );
    }
  }
  if (method.type === PayoutMethodType.PAYPAL && !isPaypalEnabled()) {
    throw new ValidationError(
      "Les versements PayPal sont temporairement désactivés",
    );
  }

  return prisma.$transaction(async (tx) => {
    const setting = await tx.platformSetting.findFirst();
    const minAmount = setting?.minPayoutAmount ?? 5000;
    const eligible = await listEligibleRevenue(tutor.id, tx);
    const totalEuros = eligible.reduce((sum, r) => sum + Number(r.net), 0);
    const totalCents = Math.round(totalEuros * 100);
    if (totalCents < minAmount) {
      throw new ValidationError(
        `Solde insuffisant. Minimum requis : ${(minAmount / 100).toFixed(2)} €`,
      );
    }

    const provider =
      method.type === PayoutMethodType.STRIPE_CONNECT
        ? PayoutProvider.STRIPE
        : PayoutProvider.PAYPAL;

    const firstRevenue = eligible[0];
    const lastRevenue = eligible[eligible.length - 1];

    const payout = await tx.payout.create({
      data: {
        tutorId: tutor.id,
        methodId: method.id,
        provider,
        amount: totalEuros,
        status: PayoutStatus.PENDING,
        requestedAt: new Date(),
        periodStart: firstRevenue?.createdAt,
        periodEnd: lastRevenue?.createdAt,
      },
    });

    await tx.payoutRevenue.createMany({
      data: eligible.map((r) => ({ payoutId: payout.id, revenueId: r.id })),
    });

    return payout;
  });
}

async function releasePayoutRevenue(
  payoutId: string,
  tx: Prisma.TransactionClient = prisma,
) {
  await tx.payoutRevenue.deleteMany({ where: { payoutId } });
}

export async function cancelPayout(
  actorUserId: string,
  payoutId: string,
  opts: { isAdmin: boolean },
): Promise<Payout> {
  const payout = await prisma.payout.findUnique({ where: { id: payoutId } });
  if (!payout) throw new NotFoundError("Payout not found");
  if (!opts.isAdmin) {
    const tutor = await requireTutor(actorUserId);
    if (payout.tutorId !== tutor.id)
      throw new ForbiddenError("Not your payout");
    if (payout.status !== PayoutStatus.PENDING) {
      throw new ValidationError(
        "Seuls les versements en attente peuvent être annulés",
      );
    }
  } else {
    const cancellableStatuses: readonly string[] = [
      PayoutStatus.PENDING,
      PayoutStatus.PROCESSING,
    ];
    if (!cancellableStatuses.includes(payout.status)) {
      throw new ValidationError("Ce versement ne peut plus être annulé");
    }
  }

  return prisma.$transaction(async (tx) => {
    await releasePayoutRevenue(payoutId, tx);
    return tx.payout.update({
      where: { id: payoutId },
      data: { status: PayoutStatus.CANCELLED },
    });
  });
}

export async function approvePayout(payoutId: string): Promise<Payout> {
  const payout = await prisma.payout.findUnique({
    where: { id: payoutId },
    include: { method: true, tutor: { include: { user: true } } },
  });
  if (!payout) throw new NotFoundError("Payout not found");
  if (payout.status !== PayoutStatus.PENDING) {
    throw new ValidationError("Ce versement n'est pas en attente");
  }
  if (!payout.method) {
    throw new ValidationError("Méthode de versement absente");
  }

  const updated = await prisma.payout.update({
    where: { id: payoutId },
    data: { status: PayoutStatus.PROCESSING, approvedAt: new Date() },
  });

  try {
    if (payout.provider === PayoutProvider.STRIPE) {
      const accountId = payout.tutor.stripeConnectAccountId;
      if (!accountId) {
        throw new ValidationError("Compte Stripe Connect absent");
      }
      const { transferId, fee } = await stripeConnect.executeTransfer(
        updated,
        accountId,
      );
      return prisma.payout.update({
        where: { id: payoutId },
        data: { providerRef: transferId, providerFee: fee },
      });
    }
    if (payout.provider === PayoutProvider.PAYPAL) {
      if (!isPaypalEnabled()) {
        throw new ValidationError("Les versements PayPal sont désactivés");
      }
      const details =
        (payout.method.accountDetails as { emailCiphertext?: string } | null) ??
        {};
      if (!details.emailCiphertext) {
        throw new ValidationError("Email PayPal absent");
      }
      const email = decryptField(details.emailCiphertext);
      const { batchId, estimatedFee } = await paypalPayouts.createBatchPayout(
        updated,
        email,
      );
      return prisma.payout.update({
        where: { id: payoutId },
        data: { providerRef: batchId, providerFee: estimatedFee },
      });
    }
    throw new ValidationError(`Provider non supporté : ${payout.provider}`);
  } catch (err) {
    const reason = err instanceof Error ? err.message : "unknown error";
    await markFailed(payoutId, reason);
    throw err;
  }
}

export async function markPaid(
  payoutId: string,
  providerRef: string,
  providerFee?: number,
): Promise<Payout> {
  const payout = await prisma.payout.findUnique({ where: { id: payoutId } });
  if (!payout) throw new NotFoundError("Payout not found");
  if (payout.status === PayoutStatus.PAID) return payout;
  return prisma.payout.update({
    where: { id: payoutId },
    data: {
      status: PayoutStatus.PAID,
      paidAt: new Date(),
      providerRef,
      providerFee: providerFee ?? payout.providerFee,
    },
  });
}

export async function markFailed(
  payoutId: string,
  reason: string,
): Promise<Payout> {
  return prisma.$transaction(async (tx) => {
    const payout = await tx.payout.findUnique({ where: { id: payoutId } });
    if (!payout) throw new NotFoundError("Payout not found");
    if (payout.status === PayoutStatus.FAILED) return payout;
    await releasePayoutRevenue(payoutId, tx);
    return tx.payout.update({
      where: { id: payoutId },
      data: {
        status: PayoutStatus.FAILED,
        failedAt: new Date(),
        failureReason: reason,
      },
    });
  });
}

export async function retryPayout(payoutId: string): Promise<Payout> {
  const payout = await prisma.payout.findUnique({ where: { id: payoutId } });
  if (!payout) throw new NotFoundError("Payout not found");
  if (payout.status !== PayoutStatus.FAILED) {
    throw new ValidationError(
      "Seuls les versements échoués peuvent être relancés",
    );
  }
  return prisma.$transaction(async (tx) => {
    const eligible = await listEligibleRevenue(payout.tutorId, tx);
    const totalEuros = eligible.reduce((sum, r) => sum + Number(r.net), 0);
    const totalCents = Math.round(totalEuros * 100);
    const setting = await tx.platformSetting.findFirst();
    const minAmount = setting?.minPayoutAmount ?? 5000;
    if (totalCents < minAmount) {
      throw new ValidationError("Solde éligible insuffisant pour relancer");
    }
    const firstRevenue = eligible[0];
    const lastRevenue = eligible[eligible.length - 1];
    const updated = await tx.payout.update({
      where: { id: payoutId },
      data: {
        status: PayoutStatus.PENDING,
        amount: totalEuros,
        failureReason: null,
        failedAt: null,
        requestedAt: new Date(),
        periodStart: firstRevenue?.createdAt,
        periodEnd: lastRevenue?.createdAt,
      },
    });
    await tx.payoutRevenue.createMany({
      data: eligible.map((r) => ({ payoutId, revenueId: r.id })),
    });
    return updated;
  });
}

export async function listPayouts(filter: {
  status?: string;
  tutorId?: string;
}) {
  return prisma.payout.findMany({
    where: {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.tutorId ? { tutorId: filter.tutorId } : {}),
    },
    include: {
      tutor: { include: { user: { select: { email: true } } } },
      method: true,
      revenues: { include: { revenue: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getPayoutById(id: string) {
  return prisma.payout.findUnique({
    where: { id },
    include: {
      tutor: { include: { user: { select: { email: true } } } },
      method: true,
      revenues: { include: { revenue: true } },
    },
  });
}

export async function findPayoutByProviderRef(
  provider: string,
  providerRef: string,
): Promise<Payout | null> {
  return prisma.payout.findFirst({
    where: { provider, providerRef },
  });
}

// ── Stripe Connect onboarding ───────────────────────────────────────────────

export async function getOrCreateStripeConnectAccount(
  userId: string,
): Promise<{ accountId: string; onboardingUrl: string }> {
  const tutor = await prisma.tutor.findUnique({
    where: { userId },
    include: { user: { select: { email: true } } },
  });
  if (!tutor) throw new NotFoundError("Tutor not found");

  let accountId = tutor.stripeConnectAccountId;
  if (!accountId) {
    accountId = await stripeConnect.createConnectAccount(tutor);
    await prisma.tutor.update({
      where: { id: tutor.id },
      data: {
        stripeConnectAccountId: accountId,
        stripeConnectStatus: "pending",
      },
    });
  }
  const onboardingUrl = await stripeConnect.createOnboardingLink(accountId);
  return { accountId, onboardingUrl };
}

function isStripeResourceMissing(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: string }).code === "resource_missing"
  );
}

export async function getStripeConnectStatus(userId: string) {
  const tutor = await prisma.tutor.findUnique({ where: { userId } });
  if (!tutor) throw new NotFoundError("Tutor not found");
  if (!tutor.stripeConnectAccountId) {
    return { status: null, onboardedAt: null };
  }
  // Proactive sync on read — cheap, keeps UI fresh.
  let synced;
  try {
    synced = await stripeConnect.syncAccountStatus(
      tutor.stripeConnectAccountId,
    );
  } catch (err) {
    if (isStripeResourceMissing(err)) {
      // Account deleted upstream or fake seed id. Clear local state so
      // tutor can restart onboarding.
      const cleared = await prisma.tutor.update({
        where: { id: tutor.id },
        data: {
          stripeConnectAccountId: null,
          stripeConnectStatus: null,
          stripeConnectOnboardedAt: null,
        },
      });
      return {
        status: cleared.stripeConnectStatus,
        onboardedAt: cleared.stripeConnectOnboardedAt,
      };
    }
    throw err;
  }
  const updated = await prisma.tutor.update({
    where: { id: tutor.id },
    data: {
      stripeConnectStatus: synced.status,
      stripeConnectOnboardedAt:
        synced.onboarded && !tutor.stripeConnectOnboardedAt
          ? new Date()
          : tutor.stripeConnectOnboardedAt,
    },
  });
  return {
    status: updated.stripeConnectStatus,
    onboardedAt: updated.stripeConnectOnboardedAt,
  };
}

export async function syncStripeConnectByAccountId(accountId: string) {
  const tutor = await prisma.tutor.findUnique({
    where: { stripeConnectAccountId: accountId },
  });
  if (!tutor) return;
  try {
    const synced = await stripeConnect.syncAccountStatus(accountId);
    await prisma.tutor.update({
      where: { id: tutor.id },
      data: {
        stripeConnectStatus: synced.status,
        stripeConnectOnboardedAt:
          synced.onboarded && !tutor.stripeConnectOnboardedAt
            ? new Date()
            : tutor.stripeConnectOnboardedAt,
      },
    });
  } catch (err) {
    if (isStripeResourceMissing(err)) {
      await prisma.tutor.update({
        where: { id: tutor.id },
        data: {
          stripeConnectAccountId: null,
          stripeConnectStatus: null,
          stripeConnectOnboardedAt: null,
        },
      });
      return;
    }
    throw err;
  }
}
