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
  user: true,
} satisfies Prisma.ChildInclude;

export function findParentByUserId(userId: string, db: DbClient = prisma) {
  return db.parent.findUnique({ where: { userId }, include: parentInclude });
}

export function findParentById(id: string, db: DbClient = prisma) {
  return db.parent.findUnique({
    where: { id },
    include: {
      ...parentInclude,
      children: {
        where: { deletedAt: null },
        select: { id: true },
      },
    },
  });
}

export function updateParentByUserId(
  userId: string,
  data: Prisma.ParentUpdateInput,
  db: DbClient = prisma,
) {
  return db.parent.update({ where: { userId }, data, include: parentInclude });
}

export function findChildrenByParentId(
  parentId: string,
  db: DbClient = prisma,
) {
  return db.child.findMany({
    where: { parentId, deletedAt: null },
    include: childInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function createChild(
  data: Prisma.ChildUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.child.create({ data, include: childInclude });
}

export function findChildById(id: string, db: DbClient = prisma) {
  return db.child.findUnique({ where: { id }, include: childInclude });
}

export function updateChildById(
  id: string,
  data: Prisma.ChildUpdateInput,
  db: DbClient = prisma,
) {
  return db.child.update({ where: { id }, data, include: childInclude });
}

export function softDeleteChild(id: string, db: DbClient = prisma) {
  return db.child.update({ where: { id }, data: { deletedAt: new Date() } });
}

export function countUpcomingSessionsForChild(
  childId: string,
  db: DbClient = prisma,
) {
  return db.session.count({
    where: {
      childId,
      startTime: { gt: new Date() },
      status: { in: ["REQUESTED", "ACCEPTED", "SCHEDULED"] },
    },
  });
}

export function countUnpaidInvoicesForParent(
  parentId: string,
  db: DbClient = prisma,
) {
  return db.invoice.count({
    where: {
      subscription: {
        parentId,
      },
      paid: false,
    },
  });
}

export function requestParentDeletion(
  userId: string,
  reason?: string,
  db: DbClient = prisma,
) {
  return db.parent.update({
    where: { userId },
    data: {
      deletionRequestedAt: new Date(),
      deletionRequestReason: reason,
    },
    include: parentInclude,
  });
}

export function findLessonById(id: string, db: DbClient = prisma) {
  return db.lesson.findUnique({ where: { id } });
}

export function assignLessonToChild(
  childId: string,
  lessonId: string,
  db: DbClient = prisma,
) {
  return db.childLessonAssignment.upsert({
    where: { childId_lessonId: { childId, lessonId } },
    update: {},
    create: { childId, lessonId },
    include: {
      lesson: {
        include: { series: true },
      },
    },
  });
}

export function listChildAssignedLessons(
  childId: string,
  db: DbClient = prisma,
) {
  return db.childLessonAssignment.findMany({
    where: { childId },
    include: {
      lesson: {
        include: { series: true },
      },
    },
    orderBy: { assignedAt: "desc" },
  });
}

export function removeChildLessonAssignment(
  childId: string,
  lessonId: string,
  db: DbClient = prisma,
) {
  return db.childLessonAssignment.delete({
    where: { childId_lessonId: { childId, lessonId } },
  });
}

export interface ChildProgress {
  progress: number;
  lessonsCompleted: number;
  totalLessons: number;
  scheduledLessons: number;
  improvementPercentage: number;
}

export async function getChildProgress(
  childId: string,
  db: DbClient = prisma,
): Promise<ChildProgress> {
  const child = await db.child.findUnique({
    where: { id: childId },
    include: {
      sessions: {
        where: { status: "COMPLETED" },
      },
    },
  });

  if (!child) {
    throw new Error("Child not found");
  }

  const lessonsCompleted = child.sessions.length;
  const totalLessons = 20;
  const scheduledSessions = await db.session.count({
    where: {
      childId,
      status: { in: ["REQUESTED", "ACCEPTED", "SCHEDULED"] },
      startTime: { gt: new Date() },
    },
  });

  const progress =
    totalLessons > 0 ? Math.round((lessonsCompleted / totalLessons) * 100) : 0;
  const improvementPercentage = Math.round(
    child.avgScore > 0 ? ((child.avgScore - 50) / 50) * 100 : 0,
  );

  return {
    progress,
    lessonsCompleted,
    totalLessons,
    scheduledLessons: scheduledSessions,
    improvementPercentage,
  };
}

export async function getFavoriteTutorIds(
  parentId: string,
  db: DbClient = prisma,
): Promise<string[]> {
  const favorites = await db.favoriteTutor.findMany({
    where: { parentId },
    select: { tutorId: true },
  });
  return favorites.map((f) => f.tutorId);
}

export async function addFavoriteTutor(
  parentId: string,
  tutorId: string,
  db: DbClient = prisma,
) {
  return db.favoriteTutor.create({
    data: { parentId, tutorId },
  });
}

export async function removeFavoriteTutor(
  parentId: string,
  tutorId: string,
  db: DbClient = prisma,
) {
  return db.favoriteTutor.delete({
    where: { parentId_tutorId: { parentId, tutorId } },
  });
}

export function createChildWithUser(
  childData: Omit<Prisma.ChildUncheckedCreateInput, "userId">,
  userId: string,
  db: DbClient = prisma,
) {
  return db.child.create({
    data: { ...childData, userId },
    include: childInclude,
  });
}

export function linkUserToChild(
  childId: string,
  userId: string,
  db: DbClient = prisma,
) {
  return db.child.update({
    where: { id: childId },
    data: { userId },
    include: childInclude,
  });
}

export function updateUserCredentials(
  userId: string,
  data: { email?: string; passwordHash?: string },
  db: DbClient = prisma,
) {
  return db.user.update({
    where: { id: userId },
    data,
  });
}
