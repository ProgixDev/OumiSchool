import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

export function findAll(db: DbClient = prisma) {
  return db.subject.findMany({ orderBy: { name: "asc" } });
}

export function findById(id: string, db: DbClient = prisma) {
  return db.subject.findUnique({ where: { id } });
}

export function findByName(name: string, db: DbClient = prisma) {
  return db.subject.findUnique({ where: { name } });
}

export function createSubject(
  data: Prisma.SubjectCreateInput,
  db: DbClient = prisma,
) {
  return db.subject.create({ data });
}

export function updateSubject(
  id: string,
  data: Prisma.SubjectUpdateInput,
  db: DbClient = prisma,
) {
  return db.subject.update({ where: { id }, data });
}

export function deleteSubject(id: string, db: DbClient = prisma) {
  return db.subject.delete({ where: { id } });
}
