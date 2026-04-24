import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const revenueInclude = {
  session: true,
  resource: {
    select: {
      id: true,
      title: true,
      price: true,
    },
  },
  tutor: {
    include: {
      user: true,
    },
  },
} satisfies Prisma.RevenueInclude;

const payoutInclude = {
  tutor: {
    include: {
      user: true,
    },
  },
  method: true,
} satisfies Prisma.PayoutInclude;

export function createRevenue(
  data: Prisma.RevenueUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.revenue.create({ data, include: revenueInclude });
}

export function findRevenueByTutorId(tutorId: string, db: DbClient = prisma) {
  return db.revenue.findMany({
    where: { tutorId },
    include: revenueInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function findRevenueByTutorUserId(
  userId: string,
  db: DbClient = prisma,
) {
  return db.revenue.findMany({
    where: {
      tutor: {
        userId,
      },
    },
    include: revenueInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function findRevenueBySessionId(
  sessionId: string,
  db: DbClient = prisma,
) {
  return db.revenue.findUnique({
    where: { sessionId },
    include: revenueInclude,
  });
}

export function aggregatePlatformRevenue(db: DbClient = prisma) {
  return db.revenue.aggregate({
    _sum: {
      gross: true,
      commission: true,
      net: true,
    },
    _count: {
      _all: true,
    },
  });
}

export function listPayoutsByTutorId(tutorId: string, db: DbClient = prisma) {
  return db.payout.findMany({
    where: { tutorId },
    include: payoutInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function createPayout(
  data: Prisma.PayoutUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.payout.create({
    data,
    include: payoutInclude,
  });
}

export async function listTutorsWithPendingPayouts(db: DbClient = prisma) {
  const tutors = await db.tutor.findMany({
    include: {
      user: true,
    },
  });

  const tutorData = await Promise.all(
    tutors.map(async (tutor) => {
      const revenues = await db.revenue.findMany({
        where: { tutorId: tutor.id },
        select: { net: true },
      });
      const payouts = await db.payout.findMany({
        where: { tutorId: tutor.id },
        select: { amount: true, status: true },
      });

      const totalEarnings = revenues.reduce((sum, r) => sum + r.net, 0);
      const totalPaid = payouts
        .filter((p) => p.status === "PAID")
        .reduce((sum, p) => sum + p.amount, 0);
      const pendingAmount = totalEarnings - totalPaid;

      return {
        tutorId: tutor.id,
        tutorName: tutor.user.email.split("@")[0],
        email: tutor.user.email,
        totalEarnings,
        totalPaid,
        pendingAmount: Math.max(0, pendingAmount),
      };
    }),
  );

  return tutorData;
}
