import { NotFoundError } from "../../shared/errors/AppError";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./revenue.repo";
import { CreatePayoutInput, RevenueRecord } from "./revenue.types";

export async function calculateSessionRevenue(
  sessionId: string,
): Promise<RevenueRecord> {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { tutor: true },
  });

  if (!session) {
    throw new NotFoundError("Session not found");
  }

  const existing = await repo.findRevenueBySessionId(sessionId);
  if (existing) {
    return existing;
  }

  const setting =
    (await prisma.platformSetting.findFirst()) ??
    (await prisma.platformSetting.create({ data: { commissionPct: 0.2 } }));

  const gross = session.price;
  const commission = Number((gross * setting.commissionPct).toFixed(2));
  const net = Number((gross - commission).toFixed(2));

  return repo.createRevenue({
    tutorId: session.tutorId,
    sessionId: session.id,
    gross,
    commission,
    net,
  });
}

export async function getTutorRevenueSummary(userIdOrTutorId: string): Promise<{
  entries: RevenueRecord[];
  totals: { gross: number; commission: number; net: number; count: number };
}> {
  const tutorByUser = await prisma.tutor.findUnique({
    where: { userId: userIdOrTutorId },
  });
  const tutorId = tutorByUser?.id ?? userIdOrTutorId;

  const entries = await repo.findRevenueByTutorId(tutorId);
  const totals = entries.reduce(
    (acc, item) => {
      acc.gross += item.gross;
      acc.commission += item.commission;
      acc.net += item.net;
      acc.count += 1;
      return acc;
    },
    { gross: 0, commission: 0, net: 0, count: 0 },
  );

  return { entries, totals };
}

type LessonTotals = {
  gross: number;
  commission: number;
  net: number;
  count: number;
};
type SeriesNode = LessonTotals & {
  seriesId: string | null;
  byLesson: Array<LessonTotals & { lessonId: string | null }>;
};
type SubjectNode = LessonTotals & {
  subjectId: string | null;
  bySeries: SeriesNode[];
};

export async function getTutorRevenueBreakdown(
  userIdOrTutorId: string,
): Promise<{
  bySubject: SubjectNode[];
  totals: LessonTotals;
}> {
  const tutorByUser = await prisma.tutor.findUnique({
    where: { userId: userIdOrTutorId },
  });
  const tutorId = tutorByUser?.id ?? userIdOrTutorId;

  const entries = await prisma.revenue.findMany({
    where: { tutorId },
    include: {
      session: { select: { subjectId: true, seriesId: true, lessonId: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // subject → series → lesson
  const subjectMap = new Map<
    string | null,
    Map<string | null, Map<string | null, LessonTotals>>
  >();

  for (const entry of entries) {
    const subjectId = entry.session?.subjectId ?? null;
    const seriesId = entry.session?.seriesId ?? null;
    const lessonId = entry.session?.lessonId ?? null;

    if (!subjectMap.has(subjectId)) subjectMap.set(subjectId, new Map());
    const seriesMap = subjectMap.get(subjectId)!;

    if (!seriesMap.has(seriesId)) seriesMap.set(seriesId, new Map());
    const lessonMap = seriesMap.get(seriesId)!;

    const prev = lessonMap.get(lessonId) ?? {
      gross: 0,
      commission: 0,
      net: 0,
      count: 0,
    };
    lessonMap.set(lessonId, {
      gross: prev.gross + entry.gross,
      commission: prev.commission + entry.commission,
      net: prev.net + entry.net,
      count: prev.count + 1,
    });
  }

  function sumMap(m: Map<unknown, LessonTotals>): LessonTotals {
    return Array.from(m.values()).reduce(
      (acc, t) => ({
        gross: acc.gross + t.gross,
        commission: acc.commission + t.commission,
        net: acc.net + t.net,
        count: acc.count + t.count,
      }),
      { gross: 0, commission: 0, net: 0, count: 0 },
    );
  }

  const bySubject: SubjectNode[] = Array.from(subjectMap.entries()).map(
    ([subjectId, seriesMap]) => {
      const bySeries: SeriesNode[] = Array.from(seriesMap.entries()).map(
        ([seriesId, lessonMap]) => {
          const byLesson = Array.from(lessonMap.entries()).map(
            ([lessonId, t]) => ({ lessonId, ...t }),
          );
          return { seriesId, ...sumMap(lessonMap), byLesson };
        },
      );
      return {
        subjectId,
        ...sumMap(new Map(bySeries.map((s) => [s.seriesId, s]))),
        bySeries,
      };
    },
  );

  const totals = sumMap(new Map(bySubject.map((s) => [s.subjectId, s])));

  return { bySubject, totals };
}

export async function getPlatformRevenueSummary(): Promise<{
  totalGross: number;
  totalCommission: number;
  totalNet: number;
  entryCount: number;
}> {
  const aggregate = await repo.aggregatePlatformRevenue();
  return {
    totalGross: aggregate._sum.gross ?? 0,
    totalCommission: aggregate._sum.commission ?? 0,
    totalNet: aggregate._sum.net ?? 0,
    entryCount: aggregate._count._all,
  };
}

export async function getTutorPayouts(userIdOrTutorId: string) {
  const tutorByUser = await prisma.tutor.findUnique({
    where: { userId: userIdOrTutorId },
  });
  const tutorId = tutorByUser?.id ?? userIdOrTutorId;
  return repo.listPayoutsByTutorId(tutorId);
}

export async function createTutorPayout(
  tutorId: string,
  data: CreatePayoutInput,
) {
  const tutor = await prisma.tutor.findUnique({ where: { id: tutorId } });
  if (!tutor) throw new NotFoundError("Tutor not found");

  return repo.createPayout({
    tutorId,
    amount: data.amount,
    reference: data.reference
      ? `${data.method} · ${data.reference}`
      : data.method,
    periodStart: data.periodStart ? new Date(data.periodStart) : undefined,
    periodEnd: data.periodEnd ? new Date(data.periodEnd) : undefined,
    paidAt: data.paidAt ? new Date(data.paidAt) : undefined,
    status: data.status ?? "RECORDED",
  });
}

export async function listTutorsWithPendingPayouts() {
  return repo.listTutorsWithPendingPayouts();
}
