import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { ActivityType, UserRole } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./performance.repo";
import { RecordActivityInput } from "./performance.types";

// ─── Authorization helpers ────────────────────────────────────────────────────

async function assertCanAccessChild(
  userId: string,
  role: string,
  childId: string,
): Promise<void> {
  if (role === UserRole.ADMIN) return;

  if (role === UserRole.PARENT) {
    const child = await prisma.child.findFirst({
      where: { id: childId, parent: { userId }, deletedAt: null },
    });
    if (!child)
      throw new ForbiddenError("Child not found or not owned by parent");
    return;
  }

  if (role === UserRole.TUTOR) {
    const session = await prisma.session.findFirst({
      where: { childId, tutor: { userId } },
    });
    if (!session)
      throw new ForbiddenError(
        "No sessions found for this child with this tutor",
      );
    return;
  }

  if (role === UserRole.CHILD) {
    const child = await prisma.child.findFirst({
      where: { id: childId, userId, deletedAt: null },
    });
    if (!child)
      throw new ForbiddenError(
        "Not authorized to access this child's performance",
      );
    return;
  }

  throw new ForbiddenError("Not authorized to access this child's performance");
}

async function assertCanRecordForChild(
  userId: string,
  role: string,
  childId: string,
  activityType?: string,
): Promise<void> {
  if (role === UserRole.ADMIN) return;

  if (role === UserRole.TUTOR) {
    const session = await prisma.session.findFirst({
      where: { childId, tutor: { userId } },
    });
    if (!session)
      throw new ForbiddenError(
        "No sessions found for this child with this tutor",
      );
    return;
  }

  if (role === UserRole.CHILD) {
    const allowed = new Set<string>([
      ActivityType.GAME,
      ActivityType.RESOURCE,
      ActivityType.LESSON,
    ]);
    if (!activityType || !allowed.has(activityType)) {
      throw new ForbiddenError(
        "Children can only record game, resource or lesson activity",
      );
    }
    const child = await prisma.child.findFirst({
      where: { id: childId, userId, deletedAt: null },
    });
    if (!child) {
      throw new ForbiddenError("Not authorized to record for this child");
    }
    return;
  }

  throw new ForbiddenError("Not authorized to record performance");
}

// ─── Service functions ────────────────────────────────────────────────────────

export async function getChildPerformance(
  userId: string,
  role: string,
  childId: string,
) {
  await assertCanAccessChild(userId, role, childId);

  const child = await prisma.child.findUnique({ where: { id: childId } });
  if (!child || child.deletedAt) throw new NotFoundError("Child not found");

  const [bySubject, recent, completedSessions, activityDates] =
    await Promise.all([
      repo.aggregateBySubject(childId),
      repo.findByChild(childId, 20),
      prisma.session.findMany({
        where: { childId, status: "COMPLETED" },
        select: { startTime: true, endTime: true, completedAt: true },
      }),
      prisma.performanceRecord.findMany({
        where: { childId },
        select: { recordedAt: true },
        orderBy: { recordedAt: "desc" },
        take: 365,
      }),
    ]);

  const subjectPerformance = bySubject.map((r) => ({
    subjectId: r.subjectId,
    avgScore: Math.round(r._avg.score ?? 0),
    activityCount: r._count._all,
  }));

  const studyTimeMinutes = completedSessions.reduce((sum, s) => {
    const mins = Math.max(
      0,
      Math.round((s.endTime.getTime() - s.startTime.getTime()) / 60000),
    );
    return sum + mins;
  }, 0);

  const sessionCount = completedSessions.length;

  const activityDays = new Set<string>();
  for (const item of activityDates) {
    activityDays.add(item.recordedAt.toISOString().slice(0, 10));
  }
  for (const s of completedSessions) {
    const marker = (s.completedAt ?? s.endTime).toISOString().slice(0, 10);
    activityDays.add(marker);
  }

  let learningStreakDays = 0;
  const cursor = new Date();
  cursor.setUTCHours(0, 0, 0, 0);
  while (activityDays.has(cursor.toISOString().slice(0, 10))) {
    learningStreakDays += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return {
    childId,
    avgScore: child.avgScore,
    attendanceRate: child.attendanceRate,
    enrolledSubjects: child.enrolledSubjects,
    studyTimeMinutes,
    sessionCount,
    learningStreakDays,
    subjectPerformance,
    recentActivities: recent,
  };
}

export async function listChildActivities(
  userId: string,
  role: string,
  childId: string,
  limit = 50,
) {
  await assertCanAccessChild(userId, role, childId);

  const child = await prisma.child.findUnique({ where: { id: childId } });
  if (!child || child.deletedAt) throw new NotFoundError("Child not found");

  return repo.findByChild(childId, limit);
}

export async function getRecommendations(
  userId: string,
  role: string,
  childId: string,
) {
  await assertCanAccessChild(userId, role, childId);

  const child = await prisma.child.findUnique({ where: { id: childId } });
  if (!child || child.deletedAt) throw new NotFoundError("Child not found");

  const [bySubject, allSubjects] = await Promise.all([
    repo.aggregateBySubject(childId, prisma, ActivityType.RESOURCE),
    prisma.subject.findMany({
      select: { id: true, name: true, color: true, icon: true },
    }),
  ]);

  const scoreMap = new Map(
    bySubject.map((r) => [r.subjectId, r._avg.score ?? 0]),
  );
  const activeSubjectIds = new Set(bySubject.map((r) => r.subjectId));

  const recommendations: Array<{
    subjectId: string;
    subjectName: string;
    color: string;
    icon: string | null;
    type: "needs_improvement" | "developing" | "explore";
    avgScore: number | null;
    message: string;
  }> = [];

  for (const subject of allSubjects) {
    if (activeSubjectIds.has(subject.id)) {
      const avg = scoreMap.get(subject.id) ?? 0;
      if (avg < 60) {
        recommendations.push({
          subjectId: subject.id,
          subjectName: subject.name,
          color: subject.color,
          icon: subject.icon,
          type: "needs_improvement",
          avgScore: Math.round(avg),
          message: `Average score of ${Math.round(avg)}% — focus on this subject to improve.`,
        });
      } else if (avg < 75) {
        recommendations.push({
          subjectId: subject.id,
          subjectName: subject.name,
          color: subject.color,
          icon: subject.icon,
          type: "developing",
          avgScore: Math.round(avg),
          message: `Average score of ${Math.round(avg)}% — keep practicing to strengthen this subject.`,
        });
      }
    } else {
      recommendations.push({
        subjectId: subject.id,
        subjectName: subject.name,
        color: subject.color,
        icon: subject.icon,
        type: "explore",
        avgScore: null,
        message: `No activity recorded yet — consider exploring this subject.`,
      });
    }
  }

  // Sort: needs_improvement first, then developing, then explore
  const order = { needs_improvement: 0, developing: 1, explore: 2 };
  recommendations.sort((a, b) => order[a.type] - order[b.type]);

  return { childId, recommendations };
}

export async function recordActivity(
  userId: string,
  role: string,
  childId: string,
  data: RecordActivityInput,
) {
  await assertCanRecordForChild(userId, role, childId, data.activityType);

  const child = await prisma.child.findUnique({ where: { id: childId } });
  if (!child || child.deletedAt) throw new NotFoundError("Child not found");

  return prisma.$transaction(async (tx) => {
    const record = await repo.createRecord(
      {
        childId,
        subjectId: data.subjectId ?? null,
        activityType: data.activityType,
        title: data.title,
        score: data.score,
        attended: data.attended,
        recordedAt: data.recordedAt ? new Date(data.recordedAt) : undefined,
      },
      tx,
    );

    await repo.refreshChildAggregates(childId, tx);
    return record;
  });
}
