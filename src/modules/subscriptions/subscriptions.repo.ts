import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const subscriptionInclude = {
  plan: true,
  invoices: {
    include: {
      payment: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  },
} satisfies Prisma.SubscriptionInclude;

export function listActivePlans(db: DbClient = prisma) {
  return db.plan.findMany({
    where: { isActive: true },
    orderBy: { price: "asc" },
  });
}

export function findPlanById(id: string, db: DbClient = prisma) {
  return db.plan.findUnique({ where: { id } });
}

export function findSubscriptionByParentId(
  parentId: string,
  db: DbClient = prisma,
) {
  return db.subscription.findUnique({
    where: { parentId },
    include: subscriptionInclude,
  });
}

export function findActiveSubscriptionByParentId(
  parentId: string,
  db: DbClient = prisma,
) {
  return db.subscription.findFirst({
    where: { parentId, status: "ACTIVE", expiresAt: { gt: new Date() } },
    include: subscriptionInclude,
  });
}

export function upsertSubscriptionForParent(
  parentId: string,
  data: {
    planId: string;
    status: string;
    startedAt: Date;
    expiresAt: Date;
  },
  db: DbClient = prisma,
) {
  return db.subscription.upsert({
    where: { parentId },
    create: {
      parentId,
      planId: data.planId,
      status: data.status,
      startedAt: data.startedAt,
      expiresAt: data.expiresAt,
    },
    update: {
      planId: data.planId,
      status: data.status,
      startedAt: data.startedAt,
      expiresAt: data.expiresAt,
    },
    include: subscriptionInclude,
  });
}

export function createInvoice(
  data: Prisma.InvoiceUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.invoice.create({
    data,
    include: {
      payment: true,
      subscription: {
        include: {
          plan: true,
        },
      },
    },
  });
}

export function listInvoicesByParentId(
  parentId: string,
  db: DbClient = prisma,
) {
  return db.invoice.findMany({
    where: { subscription: { parentId } },
    include: {
      payment: true,
      subscription: {
        include: {
          plan: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export function markSubscriptionExpired(id: string, db: DbClient = prisma) {
  return db.subscription.update({
    where: { id },
    data: { status: "EXPIRED" },
    include: subscriptionInclude,
  });
}

export function updateSubscriptionById(
  id: string,
  data: Prisma.SubscriptionUpdateInput,
  db: DbClient = prisma,
) {
  return db.subscription.update({
    where: { id },
    data,
    include: subscriptionInclude,
  });
}
