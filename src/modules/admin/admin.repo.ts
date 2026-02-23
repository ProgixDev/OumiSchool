import { prisma } from "../../shared/db/prisma";
import { TutorApprovalStatus } from "../../shared/constants/enums";

export function countUsers() {
  return prisma.user.count();
}

export function countTutors() {
  return prisma.tutor.count({ where: { approvalStatus: TutorApprovalStatus.APPROVED } });
}

export function countPendingTutors() {
  return prisma.tutor.count({ where: { approvalStatus: TutorApprovalStatus.PENDING } });
}

export function countActiveSubscriptions() {
  return prisma.subscription.count({ where: { status: "ACTIVE", expiresAt: { gt: new Date() } } });
}

export function countSessions() {
  return prisma.session.count();
}

export function countStudents() {
  return prisma.child.count({ where: { deletedAt: null } });
}

export function countSessionsToday() {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date();
  end.setUTCHours(23, 59, 59, 999);
  return prisma.session.count({
    where: { startTime: { gte: start, lte: end }, status: { in: ["ACCEPTED", "SCHEDULED", "COMPLETED"] } },
  });
}

export function countActiveSessions() {
  return prisma.session.count({ where: { status: "ACCEPTED" } });
}

export async function computePlatformSatisfactionRate(): Promise<number | null> {
  const result = await prisma.tutor.aggregate({
    where: { reviewsCount: { gt: 0 } },
    _avg: { rating: true },
    _count: { _all: true },
  });
  if (!result._count._all || result._avg.rating === null) return null;
  return Math.round((result._avg.rating / 5) * 100);
}

export function findRecentActivity(limit = 8) {
  return prisma.session.findMany({
    where: { status: { in: ["REQUESTED", "ACCEPTED", "COMPLETED", "CANCELLED"] } },
    include: {
      tutor: { include: { user: true } },
      parent: { include: { user: true } },
      child: true,
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
  });
}

export function findUpcomingClasses(limit = 5) {
  const now = new Date();
  return prisma.session.findMany({
    where: { startTime: { gt: now }, status: { in: ["ACCEPTED", "SCHEDULED"] } },
    include: {
      tutor: { include: { user: true } },
      child: true,
    },
    orderBy: { startTime: "asc" },
    take: limit,
  });
}

export function findAllTutors() {
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  return prisma.tutor.findMany({
    include: {
      user: true,
      _count: { select: { sessions: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function findAllTutorsEnriched() {
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const tutors = await prisma.tutor.findMany({
    include: {
      user: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const tutorIds = tutors.map((t) => t.id);

  const [monthSessions, completedSessions, acceptedSessions, tutorStudentPairs] = await Promise.all([
    prisma.session.groupBy({
      by: ["tutorId"],
      where: { tutorId: { in: tutorIds }, startTime: { gte: startOfMonth } },
      _count: { _all: true },
    }),
    prisma.session.groupBy({
      by: ["tutorId", "status"],
      where: { tutorId: { in: tutorIds }, status: { in: ["COMPLETED", "CANCELLED", "ACCEPTED", "SCHEDULED"] } },
      _count: { _all: true },
    }),
    // Fetch ACCEPTED sessions to approximate response time (updatedAt ≈ time of acceptance)
    prisma.session.findMany({
      where: { tutorId: { in: tutorIds }, status: "ACCEPTED" },
      select: { tutorId: true, createdAt: true, updatedAt: true },
    }),
    prisma.session.findMany({
      where: {
        tutorId: { in: tutorIds },
        status: { in: ["ACCEPTED", "SCHEDULED", "COMPLETED"] },
      },
      distinct: ["tutorId", "childId"],
      select: { tutorId: true, childId: true },
    }),
  ]);

  const monthMap = new Map(monthSessions.map((r) => [r.tutorId, r._count._all]));

  const completionMap = new Map<string, { completed: number; total: number }>();
  for (const r of completedSessions) {
    const entry = completionMap.get(r.tutorId) ?? { completed: 0, total: 0 };
    entry.total += r._count._all;
    if (r.status === "COMPLETED") entry.completed += r._count._all;
    completionMap.set(r.tutorId, entry);
  }

  const studentsCountMap = new Map<string, number>();
  for (const pair of tutorStudentPairs) {
    studentsCountMap.set(pair.tutorId, (studentsCountMap.get(pair.tutorId) ?? 0) + 1);
  }

  // responseTime: avg hours from session creation to acceptance (updatedAt proxy)
  const responseTimeAccum = new Map<string, { totalMs: number; count: number }>();
  for (const s of acceptedSessions) {
    const ms = s.updatedAt.getTime() - s.createdAt.getTime();
    if (ms >= 0) {
      const acc = responseTimeAccum.get(s.tutorId) ?? { totalMs: 0, count: 0 };
      acc.totalMs += ms;
      acc.count += 1;
      responseTimeAccum.set(s.tutorId, acc);
    }
  }

  return tutors.map((t) => {
    const cc = completionMap.get(t.id);
    const completionRate = cc && cc.total > 0 ? Math.round((cc.completed / cc.total) * 100) : 0;
    const satisfactionRate = t.reviewsCount > 0 ? Math.round((t.rating / 5) * 100) : null;
    const rt = responseTimeAccum.get(t.id);
    const responseTimeHours = rt && rt.count > 0
      ? Math.round((rt.totalMs / rt.count / 3_600_000) * 10) / 10
      : null;
    return {
      ...t,
      students: studentsCountMap.get(t.id) ?? 0,
      classesThisMonth: monthMap.get(t.id) ?? 0,
      completionRate,
      satisfactionRate,
      responseTimeHours,
    };
  });
}

export function findPendingTutors() {
  return prisma.tutor.findMany({
    where: { approvalStatus: TutorApprovalStatus.PENDING },
    include: { user: true },
    orderBy: { createdAt: "asc" },
  });
}

export function updateTutorApproval(id: string, approvalStatus: string) {
  return prisma.tutor.update({ where: { id }, data: { approvalStatus }, include: { user: true } });
}

export async function findTutorByIdForAdmin(id: string) {
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const [tutor, classesThisMonth, revenue, resources] = await Promise.all([
    prisma.tutor.findUnique({
      where: { id },
      include: {
        user: true,
        availability: { orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }] },
        sessions: {
          include: { child: true, parent: { include: { user: true } } },
          orderBy: { startTime: "asc" },
          where: { status: { in: ["ACCEPTED", "SCHEDULED"] } },
          take: 10,
        },
        lessonSeries: { include: { lessons: { include: { materials: true } } } },
        reviews: {
          include: { parent: { select: { firstName: true, lastName: true } }, child: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    }),
    prisma.session.count({ where: { tutorId: id, startTime: { gte: startOfMonth } } }),
    prisma.revenue.aggregate({ where: { tutorId: id }, _sum: { gross: true, commission: true, net: true } }),
    prisma.resource.findMany({ where: { uploaderId: undefined }, take: 0 }), // placeholder
  ]);

  if (!tutor) return null;

  const uploaderId = tutor.userId;
  const tutorResources = await prisma.resource.findMany({
    where: { uploaderId, deletedAt: null },
    orderBy: { createdAt: "desc" },
  });

  return {
    ...tutor,
    classesThisMonth,
    satisfactionRate: tutor.reviewsCount > 0 ? Math.round((tutor.rating / 5) * 100) : null,
    revenue: {
      totalGross: revenue._sum.gross ?? 0,
      totalCommission: revenue._sum.commission ?? 0,
      totalNet: revenue._sum.net ?? 0,
    },
    resources: tutorResources,
  };
}

export function findAllParents() {
  return prisma.parent.findMany({
    include: {
      user: true,
      children: { where: { deletedAt: null } },
      subscription: {
        include: {
          plan: true,
          invoices: {
            include: { payment: true },
            orderBy: { createdAt: "desc" },
            take: 5,
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export function findParentByIdForAdmin(id: string) {
  return prisma.parent.findUnique({
    where: { id },
    include: {
      user: true,
      children: { where: { deletedAt: null } },
      subscription: { include: { plan: true, invoices: { include: { payment: true }, orderBy: { createdAt: "desc" } } } },
    },
  });
}

export function updateUserStatus(userId: string, status: string) {
  return prisma.user.update({ where: { id: userId }, data: { status } });
}

export function findAllStudents() {
  return prisma.child.findMany({
    where: { deletedAt: null },
    include: { parent: { include: { user: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export function findStudentById(id: string) {
  return prisma.child.findFirst({
    where: { id },
    include: {
      parent: { include: { user: true } },
      performanceRecords: {
        orderBy: { recordedAt: "desc" },
        take: 20,
      },
    },
  });
}

export function deactivateStudent(id: string) {
  return prisma.child.update({ where: { id }, data: { deletedAt: new Date() } });
}

export function reactivateStudent(id: string) {
  return prisma.child.update({ where: { id }, data: { deletedAt: null } });
}


export function findAllResources() {
  return prisma.resource.findMany({ include: { uploader: true }, orderBy: { createdAt: "desc" } });
}

export async function getOrCreatePlatformSetting() {
  const setting = await prisma.platformSetting.findFirst();
  return setting ?? prisma.platformSetting.create({ data: { commissionPct: 0.2 } });
}

export async function updateCommissionPct(pct: number) {
  const setting = await prisma.platformSetting.findFirst();
  if (setting) {
    return prisma.platformSetting.update({ where: { id: setting.id }, data: { commissionPct: pct } });
  }
  return prisma.platformSetting.create({ data: { commissionPct: pct } });
}
