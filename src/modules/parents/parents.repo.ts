import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const parentInclude = {
  user: true,
  subscription: {
    include: {
      plan: true,
    },
  },
} satisfies Prisma.ParentInclude;

const childInclude = {
  parent: true,
  sessions: true,
} satisfies Prisma.ChildInclude;

export function findParentByUserId(userId: string, db: DbClient = prisma) {
  return db.parent.findUnique({ where: { userId }, include: parentInclude });
}

export function updateParentByUserId(
  userId: string,
  data: Prisma.ParentUpdateInput,
  db: DbClient = prisma
) {
  return db.parent.update({ where: { userId }, data, include: parentInclude });
}

export function findChildrenByParentId(parentId: string, db: DbClient = prisma) {
  return db.child.findMany({
    where: { parentId, deletedAt: null },
    include: childInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function createChild(
  data: Prisma.ChildUncheckedCreateInput,
  db: DbClient = prisma
) {
  return db.child.create({ data, include: childInclude });
}

export function findChildById(id: string, db: DbClient = prisma) {
  return db.child.findUnique({ where: { id }, include: childInclude });
}

export function updateChildById(
  id: string,
  data: Prisma.ChildUpdateInput,
  db: DbClient = prisma
) {
  return db.child.update({ where: { id }, data, include: childInclude });
}

export function softDeleteChild(id: string, db: DbClient = prisma) {
  return db.child.update({ where: { id }, data: { deletedAt: new Date() } });
}

export function countUpcomingSessionsForChild(childId: string, db: DbClient = prisma) {
  return db.session.count({
    where: {
      childId,
      startTime: { gt: new Date() },
      status: { in: ["REQUESTED", "ACCEPTED", "SCHEDULED"] },
    },
  });
}

export function countUnpaidInvoicesForParent(parentId: string, db: DbClient = prisma) {
  return db.invoice.count({
    where: {
      subscription: {
        parentId,
      },
      paid: false,
    },
  });
}
