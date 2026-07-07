import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const notificationInclude = {
  user: true,
} satisfies Prisma.NotificationInclude;

export function createNotification(
  data: {
    userId: string;
    type: string;
    payload: Prisma.InputJsonObject;
  },
  db: DbClient = prisma,
) {
  return db.notification.create({ data, include: notificationInclude });
}

export function findByUserId(userId: string, db: DbClient = prisma) {
  return db.notification.findMany({
    where: { userId, dismissedAt: null },
    include: notificationInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function dismissNotification(id: string, db: DbClient = prisma) {
  return db.notification.update({
    where: { id },
    data: { dismissedAt: new Date() },
    include: notificationInclude,
  });
}

export function findById(id: string, db: DbClient = prisma) {
  return db.notification.findUnique({
    where: { id },
    include: notificationInclude,
  });
}

export function markAsRead(id: string, db: DbClient = prisma) {
  return db.notification.update({
    where: { id },
    data: { read: true },
    include: notificationInclude,
  });
}

export function markAllAsReadForUser(userId: string, db: DbClient = prisma) {
  return db.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });
}
