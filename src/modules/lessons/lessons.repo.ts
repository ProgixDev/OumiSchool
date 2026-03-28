import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const seriesInclude = {
  lessons: {
    include: { materials: true },
    orderBy: { orderInSeries: "asc" as const },
  },
} satisfies Prisma.LessonSeriesInclude;

const lessonInclude = {
  materials: true,
  series: true,
} satisfies Prisma.LessonInclude;

// ─── Series ──────────────────────────────────────────────────────────────────

export function findAllSeries(
  filters: { tutorId?: string; subjectId?: string } = {},
  db: DbClient = prisma,
) {
  return db.lessonSeries.findMany({
    where: {
      ...(filters.tutorId ? { tutorId: filters.tutorId } : {}),
      ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
    },
    include: seriesInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function findSeriesById(id: string, db: DbClient = prisma) {
  return db.lessonSeries.findUnique({ where: { id }, include: seriesInclude });
}

export function createSeries(
  data: Prisma.LessonSeriesUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.lessonSeries.create({ data, include: seriesInclude });
}

export function updateSeries(
  id: string,
  data: Prisma.LessonSeriesUpdateInput,
  db: DbClient = prisma,
) {
  return db.lessonSeries.update({
    where: { id },
    data,
    include: seriesInclude,
  });
}

export function deleteSeries(id: string, db: DbClient = prisma) {
  return db.lessonSeries.delete({ where: { id } });
}

// ─── Lessons ─────────────────────────────────────────────────────────────────

export function findAllLessons(
  filters: { tutorId?: string; seriesId?: string; subjectId?: string } = {},
  db: DbClient = prisma,
) {
  return db.lesson.findMany({
    where: {
      ...(filters.tutorId ? { tutorId: filters.tutorId } : {}),
      ...(filters.seriesId ? { seriesId: filters.seriesId } : {}),
      ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
    },
    include: lessonInclude,
    orderBy: [{ seriesId: "asc" }, { orderInSeries: "asc" }],
  });
}

export function findLessonById(id: string, db: DbClient = prisma) {
  return db.lesson.findUnique({ where: { id }, include: lessonInclude });
}

export function createLesson(
  data: Omit<Prisma.LessonUncheckedCreateInput, "materials">,
  materials: Array<{
    title: string;
    soldSeparately: boolean;
    resourceId?: string;
  }>,
  db: DbClient = prisma,
) {
  return db.lesson.create({
    data: {
      ...data,
      materials: { create: materials },
    },
    include: lessonInclude,
  });
}

export function updateLesson(
  id: string,
  data: Prisma.LessonUpdateInput,
  db: DbClient = prisma,
) {
  return db.lesson.update({ where: { id }, data, include: lessonInclude });
}

export function deleteLesson(id: string, db: DbClient = prisma) {
  return db.lesson.delete({ where: { id } });
}

export async function replaceLessonMaterials(
  lessonId: string,
  materials: Array<{
    title: string;
    soldSeparately: boolean;
    resourceId?: string;
  }>,
) {
  await prisma.$transaction([
    prisma.lessonMaterial.deleteMany({ where: { lessonId } }),
    prisma.lessonMaterial.createMany({
      data: materials.map((m) => ({ ...m, lessonId })),
    }),
  ]);
}

export function findChildAssignedLessons(
  userId: string,
  db: DbClient = prisma,
) {
  return db.childLessonAssignment.findMany({
    where: { child: { userId } },
    include: {
      lesson: { include: lessonInclude },
    },
    orderBy: { assignedAt: "desc" },
  });
}

export function findTutorLessonsGrouped(
  tutorId: string,
  db: DbClient = prisma,
) {
  return db.lessonSeries.findMany({
    where: { tutorId },
    include: seriesInclude,
    orderBy: { createdAt: "desc" },
  });
}
