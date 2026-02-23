import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const revenueInclude = {
  session: true,
  tutor: {
    include: {
      user: true,
    },
  },
} satisfies Prisma.RevenueInclude;

export function createRevenue(
  data: Prisma.RevenueUncheckedCreateInput,
  db: DbClient = prisma
) {
  return db.revenue.create({ data, include: revenueInclude });
}

export function findRevenueByTutorId(tutorId: string, db: DbClient = prisma) {
  return db.revenue.findMany({ where: { tutorId }, include: revenueInclude, orderBy: { createdAt: "desc" } });
}

export function findRevenueByTutorUserId(userId: string, db: DbClient = prisma) {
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

export function findRevenueBySessionId(sessionId: string, db: DbClient = prisma) {
  return db.revenue.findUnique({ where: { sessionId }, include: revenueInclude });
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
