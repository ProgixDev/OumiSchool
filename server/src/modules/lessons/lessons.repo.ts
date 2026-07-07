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
  user: {
    select: {
      id: true,
      email: true,
      role: true,
      parent: { select: { firstName: true, lastName: true } },
      tutor: { select: { firstName: true, lastName: true } },
    },
  },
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
  filters: {
    userId?: string;
    seriesId?: string;
    subjectId?: string;
    grade?: string;
  } = {},
  db: DbClient = prisma,
) {
  return db.lesson.findMany({
    where: {
      ...(filters.userId ? { userId: filters.userId } : {}),
      ...(filters.seriesId ? { seriesId: filters.seriesId } : {}),
      ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
      ...(filters.grade ? { grade: filters.grade } : {}),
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
    resourceId?: string;
    locked?: boolean;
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
    resourceId?: string;
    locked?: boolean;
  }>,
) {
  await prisma.$transaction([
    prisma.lessonMaterial.deleteMany({ where: { lessonId } }),
    prisma.lessonMaterial.createMany({
      data: materials.map((m) => ({ ...m, lessonId })),
    }),
  ]);
}

export function countLessonCalendarEvents(
  lessonId: string,
  db: DbClient = prisma,
) {
  return db.calendarEvent.count({ where: { lessonId } });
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
