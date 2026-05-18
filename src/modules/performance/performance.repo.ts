import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

export function findByChild(
  childId: string,
  limit = 50,
  db: DbClient = prisma,
) {
  return db.performanceRecord.findMany({
    where: { childId },
    orderBy: { recordedAt: "desc" },
    take: limit,
  });
}

export function findByChildAndSubject(
  childId: string,
  subjectId: string,
  db: DbClient = prisma,
) {
  return db.performanceRecord.findMany({
    where: { childId, subjectId },
    orderBy: { recordedAt: "desc" },
  });
}

export function aggregateBySubject(
  childId: string,
  db: DbClient = prisma,
  excludeActivityType?: string,
) {
  return db.performanceRecord.groupBy({
    by: ["subjectId"],
    where: {
      childId,
      ...(excludeActivityType && {
        activityType: { not: excludeActivityType },
      }),
    },
    _avg: { score: true },
    _count: { _all: true },
  });
}

export function countAttended(childId: string, db: DbClient = prisma) {
  return db.performanceRecord.aggregate({
    where: { childId },
    _count: { _all: true },
    _avg: { score: true },
  });
}

export function countAttendedByChild(childId: string, db: DbClient = prisma) {
  return db.$queryRaw<[{ total: bigint; attended: bigint }]>`
    SELECT COUNT(*) as total, SUM(CASE WHEN attended THEN 1 ELSE 0 END) as attended
    FROM "PerformanceRecord"
    WHERE "childId" = ${childId}
  `;
}

export function createRecord(
  data: Prisma.PerformanceRecordUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.performanceRecord.create({ data });
}

/**
 * Recompute avgScore, attendanceRate, and enrolledSubjects for a child
 * from all their PerformanceRecords and write back to Child row.
 * Call this inside the same transaction as createRecord for consistency.
 */
export async function refreshChildAggregates(
  childId: string,
  db: DbClient = prisma,
): Promise<void> {
  const [bySubject, attendanceRows, distinctSubjects] = await Promise.all([
    db.performanceRecord.groupBy({
      by: ["subjectId"],
      where: { childId },
      _avg: { score: true },
    }),
    db.$queryRaw<[{ total: bigint; attended: bigint }]>`
      SELECT COUNT(*) as total, SUM(CASE WHEN attended THEN 1 ELSE 0 END) as attended
      FROM "PerformanceRecord"
      WHERE "childId" = ${childId}
    `,
    db.performanceRecord.findMany({
      where: { childId },
      distinct: ["subjectId"],
      select: { subjectId: true },
    }),
  ]);

  const scores = bySubject.map((r) => r._avg.score ?? 0);
  const avgScore =
    scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

  const total = Number(attendanceRows[0]?.total ?? 0);
  const attended = Number(attendanceRows[0]?.attended ?? 0);
  const attendanceRate = total > 0 ? Math.round((attended / total) * 100) : 0;

  const enrolledSubjects = distinctSubjects
    .map((d) => d.subjectId)
    .filter((id): id is string => id !== null);

  await db.child.update({
    where: { id: childId },
    data: {
      avgScore: Math.round(avgScore * 10) / 10,
      attendanceRate,
      enrolledSubjects,
    },
  });
}

export function findDistinctSubjectsByChild(
  childId: string,
  db: DbClient = prisma,
) {
  return db.performanceRecord.findMany({
    where: { childId },
    distinct: ["subjectId"],
    select: { subjectId: true },
  });
}
