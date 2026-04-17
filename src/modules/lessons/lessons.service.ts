import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { UserRole } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./lessons.repo";
import {
  CreateLessonInput,
  CreateLessonSeriesInput,
  ListLessonsQuery,
  ListSeriesQuery,
  UpdateLessonInput,
  UpdateLessonSeriesInput,
} from "./lessons.types";

type MaterialInput = { title: string; resourceId?: string };
type AnnotatedMaterial = MaterialInput & { locked: boolean };

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function requireTutorId(userId: string): Promise<string> {
  const tutor = await prisma.tutor.findUnique({ where: { userId } });
  if (!tutor) throw new NotFoundError("Tutor profile not found");
  return tutor.id;
}

function assertSeriesOwnerOrAdmin(
  resourceTutorId: string,
  requestingTutorId: string | null,
  role: string,
): void {
  if (role === UserRole.ADMIN) return;
  if (resourceTutorId !== requestingTutorId) {
    throw new ForbiddenError(
      "Only the owning tutor or an admin can modify this resource",
    );
  }
}

async function resolveParentId(userId: string): Promise<string | null> {
  const parent = await prisma.parent.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (parent) return parent.id;
  const child = await prisma.child.findFirst({
    where: { userId },
    select: { parentId: true },
  });
  return child?.parentId ?? null;
}

async function annotateMaterialsWithEntitlement(
  userId: string,
  role: string,
  materials: MaterialInput[],
): Promise<AnnotatedMaterial[]> {
  const resourceIds = Array.from(
    new Set(
      materials.map((m) => m.resourceId).filter((id): id is string => !!id),
    ),
  );

  if (role === UserRole.ADMIN || resourceIds.length === 0) {
    return materials.map((m) => ({ ...m, locked: false }));
  }

  const [resources, parentId] = await Promise.all([
    prisma.resource.findMany({
      where: { id: { in: resourceIds } },
      select: { id: true, uploaderId: true },
    }),
    resolveParentId(userId),
  ]);

  const uploaderByResource = new Map(
    resources.map((r) => [r.id, r.uploaderId] as const),
  );

  const entitlements = parentId
    ? await prisma.resourceEntitlement.findMany({
        where: {
          parentId,
          resourceId: { in: resourceIds },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { resourceId: true },
      })
    : [];
  const entitledIds = new Set(entitlements.map((e) => e.resourceId));

  return materials.map((m) => {
    if (!m.resourceId) return { ...m, locked: false };
    if (uploaderByResource.get(m.resourceId) === userId) {
      return { ...m, locked: false };
    }
    return { ...m, locked: !entitledIds.has(m.resourceId) };
  });
}

function assertLessonOwnerOrAdmin(
  resourceUserId: string,
  requestingUserId: string,
  role: string,
): void {
  if (role === UserRole.ADMIN) return;
  if (resourceUserId !== requestingUserId) {
    throw new ForbiddenError(
      "Only the lesson owner or an admin can modify this resource",
    );
  }
}

// ─── Lesson Series ────────────────────────────────────────────────────────────

export function listSeries(filters: ListSeriesQuery = {}) {
  return repo.findAllSeries(filters);
}

export async function getSeriesById(id: string) {
  const series = await repo.findSeriesById(id);
  if (!series) throw new NotFoundError("Lesson series not found");
  return series;
}

export async function createSeries(
  userId: string,
  data: CreateLessonSeriesInput,
) {
  const tutorId = await requireTutorId(userId);
  return repo.createSeries({ tutorId, ...data });
}

export async function updateSeries(
  userId: string,
  role: string,
  id: string,
  data: UpdateLessonSeriesInput,
) {
  const series = await repo.findSeriesById(id);
  if (!series) throw new NotFoundError("Lesson series not found");

  const tutorId = role === UserRole.ADMIN ? null : await requireTutorId(userId);
  assertSeriesOwnerOrAdmin(series.tutorId, tutorId, role);

  return repo.updateSeries(id, data);
}

export async function deleteSeries(userId: string, role: string, id: string) {
  const series = await repo.findSeriesById(id);
  if (!series) throw new NotFoundError("Lesson series not found");

  const tutorId = role === UserRole.ADMIN ? null : await requireTutorId(userId);
  assertSeriesOwnerOrAdmin(series.tutorId, tutorId, role);

  await repo.deleteSeries(id);
}

// ─── Lessons ─────────────────────────────────────────────────────────────────

export function listLessons(filters: ListLessonsQuery = {}) {
  return repo.findAllLessons(filters);
}

export function getMyLessons(userId: string) {
  return repo.findAllLessons({ userId });
}

export async function getLessonById(id: string) {
  const lesson = await repo.findLessonById(id);
  if (!lesson) throw new NotFoundError("Lesson not found");
  return lesson;
}

export async function getLessonUsage(id: string) {
  const lesson = await repo.findLessonById(id);
  if (!lesson) throw new NotFoundError("Lesson not found");
  const calendarEventCount = await repo.countLessonCalendarEvents(id);
  return { calendarEventCount };
}

export async function getTutorLessonsGrouped(tutorId: string) {
  return repo.findTutorLessonsGrouped(tutorId);
}

export async function createLesson(
  userId: string,
  role: string,
  data: CreateLessonInput,
) {
  // Series is tutor-only — validate ownership when provided
  if (data.seriesId) {
    const tutorId = await requireTutorId(userId);
    const series = await repo.findSeriesById(data.seriesId);
    if (!series || series.tutorId !== tutorId) {
      throw new ForbiddenError(
        "Series not found or does not belong to this tutor",
      );
    }
  }

  const { materials = [], ...lessonData } = data;
  const annotated = await annotateMaterialsWithEntitlement(
    userId,
    role,
    materials,
  );
  return repo.createLesson({ userId, ...lessonData }, annotated);
}

export async function updateLesson(
  userId: string,
  role: string,
  id: string,
  data: UpdateLessonInput,
) {
  const lesson = await repo.findLessonById(id);
  if (!lesson) throw new NotFoundError("Lesson not found");

  assertLessonOwnerOrAdmin(lesson.userId, userId, role);

  const { materials, ...lessonData } = data;

  if (materials !== undefined) {
    const annotated = await annotateMaterialsWithEntitlement(
      userId,
      role,
      materials,
    );
    await repo.replaceLessonMaterials(id, annotated);
  }

  return repo.updateLesson(id, lessonData);
}

export async function deleteLesson(userId: string, role: string, id: string) {
  const lesson = await repo.findLessonById(id);
  if (!lesson) throw new NotFoundError("Lesson not found");

  assertLessonOwnerOrAdmin(lesson.userId, userId, role);

  await repo.deleteLesson(id);
}
