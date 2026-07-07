import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const userProfileInclude = {
  parent: true,
  tutor: true,
  child: true,
} satisfies Prisma.UserInclude;

export function findById(id: string, db: DbClient = prisma) {
  return db.user.findUnique({ where: { id }, include: userProfileInclude });
}

export function findByEmail(email: string, db: DbClient = prisma) {
  return db.user.findUnique({ where: { email }, include: userProfileInclude });
}

export function updateById(
  id: string,
  data: Prisma.UserUpdateInput,
  db: DbClient = prisma,
) {
  return db.user.update({ where: { id }, data, include: userProfileInclude });
}

export function savePushToken(
  userId: string,
  token: string | null,
  db: DbClient = prisma,
) {
  return db.user.update({
    where: { id: userId },
    data: { expoPushToken: token },
    select: { id: true },
  });
}

export function updateParentProfileByUserId(
  userId: string,
  data: Prisma.ParentUpdateInput,
  db: DbClient = prisma,
) {
  return db.parent.update({ where: { userId }, data, include: { user: true } });
}
