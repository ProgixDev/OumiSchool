import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const sessionInclude = {
  tutor: {
    include: {
      user: true,
    },
  },
  child: true,
  parent: {
    include: {
      user: true,
    },
  },
  revenue: true,
  sessionChildren: {
    include: { child: true },
  },
} satisfies Prisma.SessionInclude;

export function findSessionById(id: string, db: DbClient = prisma) {
  return db.session.findUnique({ where: { id }, include: sessionInclude });
}

export function listSessionsByRole(
  input: { role: string; userId: string },
  db: DbClient = prisma,
) {
  const where: Prisma.SessionWhereInput =
    input.role === "ADMIN"
      ? {}
      : input.role === "PARENT"
        ? { parent: { userId: input.userId } }
        : input.role === "TUTOR"
          ? { tutor: { userId: input.userId } }
          : input.role === "CHILD"
            ? { child: { userId: input.userId } }
            : { id: "__none__" };

  return db.session.findMany({
    where,
    include: sessionInclude,
    orderBy: { startTime: "desc" },
  });
}

export function findOverlappingSessions(
  tutorId: string,
  startTime: Date,
  endTime: Date,
  excludeId?: string,
  db: DbClient = prisma,
) {
  return db.session.findMany({
    where: {
      tutorId,
      id: excludeId ? { not: excludeId } : undefined,
      status: { in: ["PENDING_PAYMENT", "REQUESTED", "ACCEPTED", "SCHEDULED"] },
      startTime: { lt: endTime },
      endTime: { gt: startTime },
    },
  });
}

export function findBookedSlots(
  tutorId: string,
  from: Date,
  to: Date,
  db: DbClient = prisma,
) {
  return db.session.findMany({
    where: {
      tutorId,
      status: { in: ["PENDING_PAYMENT", "REQUESTED", "ACCEPTED", "SCHEDULED"] },
      startTime: { lt: to },
      endTime: { gt: from },
    },
    select: {
      startTime: true,
      endTime: true,
    },
    orderBy: { startTime: "asc" },
  });
}

export function createSession(
  data: Prisma.SessionUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.session.create({ data, include: sessionInclude });
}

export function updateSessionById(
  id: string,
  data: Prisma.SessionUpdateInput,
  db: DbClient = prisma,
) {
  return db.session.update({ where: { id }, data, include: sessionInclude });
}
