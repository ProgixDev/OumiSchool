import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const resourceInclude = {
  uploader: {
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
    },
  },
} satisfies Prisma.ResourceInclude;

export function findPublished(
  filters: {
    uploaderId?: string;
    subject?: string;
    grade?: string;
    isGame?: boolean;
  } = {},
  db: DbClient = prisma,
) {
  return db.resource.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      isGame: filters.isGame ?? false,
      ...(filters.uploaderId ? { uploaderId: filters.uploaderId } : {}),
      ...(filters.subject ? { subject: filters.subject } : {}),
      ...(filters.grade ? { grade: filters.grade } : {}),
    },
    include: resourceInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function findById(id: string, db: DbClient = prisma) {
  return db.resource.findUnique({ where: { id }, include: resourceInclude });
}

export function createResource(
  data: Prisma.ResourceUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.resource.create({ data, include: resourceInclude });
}

export function updateResource(
  id: string,
  data: Prisma.ResourceUpdateInput,
  db: DbClient = prisma,
) {
  return db.resource.update({ where: { id }, data, include: resourceInclude });
}

export function archiveResource(id: string, db: DbClient = prisma) {
  return db.resource.update({
    where: { id },
    data: { status: "ARCHIVED", deletedAt: new Date() },
    include: resourceInclude,
  });
}

export function incrementViewCount(id: string, db: DbClient = prisma) {
  return db.resource.update({
    where: { id },
    data: { views: { increment: 1 } },
    include: resourceInclude,
  });
}

export function incrementDownloadCount(id: string, db: DbClient = prisma) {
  return db.resource.update({
    where: { id },
    data: { downloads: { increment: 1 } },
    include: resourceInclude,
  });
}

export function findByUploader(uploaderId: string, db: DbClient = prisma) {
  return db.resource.findMany({
    where: {
      uploaderId,
      deletedAt: null,
    },
    include: resourceInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function findAllForAdmin(db: DbClient = prisma) {
  return db.resource.findMany({
    include: resourceInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function findOrdersByResourceId(
  resourceId: string,
  db: DbClient = prisma,
) {
  return db.order.findMany({
    where: {
      items: { some: { resourceId } },
      status: { in: ["PAID", "REFUNDED"] },
    },
    include: {
      items: { where: { resourceId } },
      parent: {
        select: {
          firstName: true,
          lastName: true,
          avatarUrl: true,
          user: { select: { email: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export function findLibraryEntriesByResourceId(
  resourceId: string,
  db: DbClient = prisma,
) {
  return db.resourceEntitlement.findMany({
    where: { resourceId, orderId: null },
    include: {
      parent: {
        select: {
          firstName: true,
          lastName: true,
          avatarUrl: true,
          user: { select: { email: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}
