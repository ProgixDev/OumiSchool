import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError";
import { SubscriptionStatus } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./subscriptions.repo";
import {
  CreateSubscriptionInput,
  PlanRecord,
  SubscriptionRecord,
} from "./subscriptions.types";

async function requireParent(
  userId: string,
): Promise<{ id: string; userId: string }> {
  const parent = await prisma.parent.findUnique({ where: { userId } });
  if (!parent) {
    throw new NotFoundError("Parent profile not found");
  }

  return parent;
}

function isExpired(expiresAt: Date): boolean {
  return expiresAt.getTime() <= Date.now();
}

async function hydrateSubscription(
  parentId: string,
): Promise<SubscriptionRecord | null> {
  const subscription = await repo.findSubscriptionByParentId(parentId);
  if (!subscription) {
    return null;
  }

  if (
    subscription.status === SubscriptionStatus.ACTIVE &&
    isExpired(subscription.expiresAt)
  ) {
    return repo.markSubscriptionExpired(subscription.id);
  }

  return subscription;
}

export async function listPlans(): Promise<PlanRecord[]> {
  return repo.listActivePlans();
}

export async function createSubscription(
  userId: string,
  data: CreateSubscriptionInput,
): Promise<{ subscription: SubscriptionRecord; invoiceId: string }> {
  const parent = await requireParent(userId);
  const plan = await repo.findPlanById(data.planId);
  if (!plan || !plan.isActive) {
    throw new NotFoundError("Plan not found");
  }

  const existing = await hydrateSubscription(parent.id);
  if (
    existing?.status === SubscriptionStatus.ACTIVE &&
    !isExpired(existing.expiresAt)
  ) {
    throw new ConflictError("Only one active subscription is allowed");
  }

  const startedAt = new Date();
  const expiresAt = new Date(startedAt);
  expiresAt.setDate(expiresAt.getDate() + 30);

  const result = await prisma.$transaction(async (tx) => {
    const subscription = await repo.upsertSubscriptionForParent(
      parent.id,
      {
        planId: plan.id,
        status: SubscriptionStatus.INACTIVE,
        startedAt,
        expiresAt,
      },
      tx,
    );

    const invoice = await repo.createInvoice(
      {
        subscriptionId: subscription.id,
        amount: plan.price,
        paid: false,
      },
      tx,
    );

    return { subscription, invoiceId: invoice.id };
  });

  return result;
}

export async function getCurrentSubscription(
  userId: string,
): Promise<SubscriptionRecord | null> {
  const parent = await requireParent(userId);
  return hydrateSubscription(parent.id);
}

export async function cancelSubscription(
  userId: string,
): Promise<SubscriptionRecord> {
  const parent = await requireParent(userId);
  const subscription = await hydrateSubscription(parent.id);
  if (!subscription) {
    throw new NotFoundError("Subscription not found");
  }

  if (subscription.status === SubscriptionStatus.CANCELLED) {
    return subscription;
  }

  if (subscription.status === SubscriptionStatus.EXPIRED) {
    throw new ForbiddenError("Cannot cancel an expired subscription");
  }

  return repo.updateSubscriptionById(subscription.id, {
    status: SubscriptionStatus.CANCELLED,
  });
}

export async function listInvoices(userId: string) {
  const parent = await requireParent(userId);
  return repo.listInvoicesByParentId(parent.id);
}
