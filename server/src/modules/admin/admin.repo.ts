import { prisma } from "../../shared/db/prisma";
import { TutorApprovalStatus } from "../../shared/constants/enums";

export function countUsers() {
  return prisma.user.count();
}

export function countTutors() {
  return prisma.tutor.count({
    where: { approvalStatus: TutorApprovalStatus.APPROVED },
  });
}

export function countAllTutors() {
  return prisma.tutor.count();
}

export function countPendingTutors() {
  return prisma.tutor.count({
    where: { approvalStatus: TutorApprovalStatus.PENDING },
  });
}

export function countActiveParents() {
  return prisma.parent.count({
    where: {
      user: { status: "ACTIVE" },
    },
  });
}

export function countActiveSubscriptions() {
  return prisma.subscription.count({
    where: { status: "ACTIVE", expiresAt: { gt: new Date() } },
  });
}

export function countSessions() {
  return prisma.session.count();
}

export function countStudents() {
  return prisma.child.count({ where: { deletedAt: null } });
}

export function countResources() {
  return prisma.resource.count({ where: { deletedAt: null } });
}

export function countSessionsToday() {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date();
  end.setUTCHours(23, 59, 59, 999);
  return prisma.session.count({
    where: {
      startTime: { gte: start, lte: end },
      status: { in: ["ACCEPTED", "SCHEDULED", "COMPLETED"] },
    },
  });
}

export async function getClassesScheduledPerDay(days = 7) {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  const rows = await prisma.session.findMany({
    where: {
      startTime: { gte: start },
      status: { in: ["ACCEPTED", "SCHEDULED", "COMPLETED"] },
    },
    select: { startTime: true },
    orderBy: { startTime: "asc" },
  });

  const buckets = new Map<string, number>();
  for (let i = 0; i < days; i += 1) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    buckets.set(d.toISOString().slice(0, 10), 0);
  }

  for (const row of rows) {
    const key = row.startTime.toISOString().slice(0, 10);
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
  }

  return Array.from(buckets.entries()).map(([date, count]) => ({
    date,
    count,
  }));
}

export async function aggregateRevenueSummary() {
  const aggregate = await prisma.revenue.aggregate({
    _sum: { gross: true, commission: true, net: true },
    _count: { _all: true },
  });

  return {
    totalGross: aggregate._sum.gross ?? 0,
    totalCommission: aggregate._sum.commission ?? 0,
    totalNet: aggregate._sum.net ?? 0,
    entryCount: aggregate._count._all,
  };
}

export function countActiveSessions() {
  return prisma.session.count({ where: { status: "ACCEPTED" } });
}

export async function computePlatformSatisfactionRate(): Promise<
  number | null
> {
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
    where: {
      status: { in: ["REQUESTED", "ACCEPTED", "COMPLETED", "CANCELLED"] },
    },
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
    where: {
      startTime: { gt: now },
      status: { in: ["ACCEPTED", "SCHEDULED"] },
    },
    include: {
      tutor: { include: { user: true } },
      child: true,
      sessionChildren: true,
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

  const [
    monthSessions,
    completedSessions,
    acceptedSessions,
    tutorStudentPairs,
    revenueByTutor,
  ] = await Promise.all([
    prisma.session.groupBy({
      by: ["tutorId"],
      where: { tutorId: { in: tutorIds }, startTime: { gte: startOfMonth } },
      _count: { _all: true },
    }),
    prisma.session.groupBy({
      by: ["tutorId", "status"],
      where: {
        tutorId: { in: tutorIds },
        status: { in: ["COMPLETED", "CANCELLED", "ACCEPTED", "SCHEDULED"] },
      },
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
    prisma.revenue.groupBy({
      by: ["tutorId"],
      where: { tutorId: { in: tutorIds } },
      _sum: { gross: true, commission: true, net: true },
    }),
  ]);

  const monthMap = new Map(
    monthSessions.map((r) => [r.tutorId, r._count._all]),
  );

  const completionMap = new Map<string, { completed: number; total: number }>();
  for (const r of completedSessions) {
    const entry = completionMap.get(r.tutorId) ?? { completed: 0, total: 0 };
    entry.total += r._count._all;
    if (r.status === "COMPLETED") entry.completed += r._count._all;
    completionMap.set(r.tutorId, entry);
  }

  const studentsCountMap = new Map<string, number>();
  for (const pair of tutorStudentPairs) {
    studentsCountMap.set(
      pair.tutorId,
      (studentsCountMap.get(pair.tutorId) ?? 0) + 1,
    );
  }

  const revenueMap = new Map(
    revenueByTutor.map((r) => [
      r.tutorId,
      {
        gross: r._sum.gross ?? 0,
        commission: r._sum.commission ?? 0,
        net: r._sum.net ?? 0,
      },
    ]),
  );

  // responseTime: avg hours from session creation to acceptance (updatedAt proxy)
  const responseTimeAccum = new Map<
    string,
    { totalMs: number; count: number }
  >();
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
    const completionRate =
      cc && cc.total > 0 ? Math.round((cc.completed / cc.total) * 100) : 0;
    const satisfactionRate =
      t.reviewsCount > 0 ? Math.round((t.rating / 5) * 100) : null;
    const rt = responseTimeAccum.get(t.id);
    const responseTimeHours =
      rt && rt.count > 0
        ? Math.round((rt.totalMs / rt.count / 3_600_000) * 10) / 10
        : null;
    return {
      ...t,
      students: studentsCountMap.get(t.id) ?? 0,
      classesThisMonth: monthMap.get(t.id) ?? 0,
      completionRate,
      satisfactionRate,
      responseTimeHours,
      revenue: revenueMap.get(t.id) ?? { gross: 0, commission: 0, net: 0 },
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
  return prisma.tutor.update({
    where: { id },
    data: { approvalStatus },
    include: { user: true },
  });
}

export async function findTutorByIdForAdmin(id: string) {
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const [tutor, classesThisMonth, revenue] = await Promise.all([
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
        lessonSeries: {
          include: { lessons: { include: { materials: true } } },
        },
        reviews: {
          include: {
            parent: { select: { firstName: true, lastName: true } },
            child: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    }),
    prisma.session.count({
      where: { tutorId: id, startTime: { gte: startOfMonth } },
    }),
    prisma.revenue.aggregate({
      where: { tutorId: id },
      _sum: { gross: true, commission: true, net: true },
    }),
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
    satisfactionRate:
      tutor.reviewsCount > 0 ? Math.round((tutor.rating / 5) * 100) : null,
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
      subscription: {
        include: {
          plan: true,
          invoices: {
            include: { payment: true },
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  });
}

export function findAllPayouts() {
  return prisma.payout.findMany({
    include: {
      tutor: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          user: { select: { email: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export function createTutorPayout(data: {
  tutorId: string;
  amount: number;
  method: string;
  reference?: string;
  periodStart?: Date;
  periodEnd?: Date;
  paidAt?: Date;
  status: string;
}) {
  const { method, ...rest } = data;
  return prisma.payout.create({
    data: {
      ...rest,
      provider: "manual",
      reference: rest.reference ? `${method} · ${rest.reference}` : method,
    },
    include: { tutor: { include: { user: true } } },
  });
}

export function findAllOrders() {
  return prisma.order.findMany({
    include: {
      items: true,
      parent: {
        include: {
          user: { select: { email: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export function findOrdersByParentId(parentId: string) {
  return prisma.order.findMany({
    where: { parentId },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
}

export function findOrdersByResourceId(resourceId: string) {
  return prisma.order.findMany({
    where: {
      items: { some: { resourceId } },
      status: { in: ["PAID", "REFUNDED"] },
    },
    include: {
      items: { where: { resourceId } },
      parent: {
        include: {
          user: { select: { email: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export function findLibraryEntriesByResourceId(resourceId: string) {
  return prisma.resourceEntitlement.findMany({
    where: { resourceId, orderId: null },
    include: {
      parent: {
        include: {
          user: { select: { email: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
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
  return prisma.child.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}

export function reactivateStudent(id: string) {
  return prisma.child.update({ where: { id }, data: { deletedAt: null } });
}

export function findAllResources() {
  return prisma.resource.findMany({
    include: { uploader: true },
    orderBy: { createdAt: "desc" },
  });
}

export function findResourceById(id: string) {
  return prisma.resource.findUnique({
    where: { id },
    include: { uploader: true },
  });
}

export function updateResourceStatus(id: string, status: string) {
  return prisma.resource.update({
    where: { id },
    data: {
      status,
      deletedAt: status === "ARCHIVED" ? new Date() : null,
    },
    include: { uploader: true },
  });
}

export function archiveResource(id: string) {
  return prisma.resource.update({
    where: { id },
    data: {
      status: "ARCHIVED",
      deletedAt: new Date(),
    },
    include: { uploader: true },
  });
}

export async function getOrCreatePlatformSetting() {
  const setting = await prisma.platformSetting.findFirst();
  return (
    setting ?? prisma.platformSetting.create({ data: { commissionPct: 0.2 } })
  );
}

export async function updateCommissionPct(pct: number) {
  const setting = await prisma.platformSetting.findFirst();
  if (setting) {
    return prisma.platformSetting.update({
      where: { id: setting.id },
      data: { commissionPct: pct },
    });
  }
  return prisma.platformSetting.create({ data: { commissionPct: pct } });
}

export async function getAllPlans() {
  return prisma.plan.findMany({
    orderBy: { price: "asc" },
    include: {
      _count: {
        select: { subscriptions: true },
      },
    },
  });
}

export async function getPlanById(id: string) {
  return prisma.plan.findUnique({
    where: { id },
    include: {
      _count: {
        select: { subscriptions: true },
      },
    },
  });
}

export async function createPlan(data: {
  name: string;
  price: number;
  description?: string;
  features: string[];
  maxChildren: number | null;
  includesFreeResources?: boolean;
  includesPaidResources?: boolean;
  maxResourceDownloads?: number;
  hasPrioritySupport?: boolean;
  hasAdvancedAnalytics?: boolean;
}) {
  return prisma.plan.create({
    data: {
      name: data.name,
      price: data.price,
      description: data.description,
      features: data.features,
      maxChildren: data.maxChildren,
      includesFreeResources: data.includesFreeResources ?? false,
      includesPaidResources: data.includesPaidResources ?? false,
      maxResourceDownloads: data.maxResourceDownloads ?? 0,
      hasPrioritySupport: data.hasPrioritySupport ?? false,
      hasAdvancedAnalytics: data.hasAdvancedAnalytics ?? false,
      isActive: true,
    },
    include: {
      _count: {
        select: { subscriptions: true },
      },
    },
  });
}

export async function updatePlan(
  id: string,
  data: {
    name?: string;
    price?: number;
    description?: string;
    features?: string[];
    maxChildren?: number | null;
    isActive?: boolean;
    includesFreeResources?: boolean;
    includesPaidResources?: boolean;
    maxResourceDownloads?: number;
    hasPrioritySupport?: boolean;
    hasAdvancedAnalytics?: boolean;
  },
) {
  return prisma.plan.update({
    where: { id },
    data,
    include: {
      _count: {
        select: { subscriptions: true },
      },
    },
  });
}

export async function deletePlan(id: string) {
  return prisma.plan.update({
    where: { id },
    data: { isActive: false },
    include: {
      _count: {
        select: { subscriptions: true },
      },
    },
  });
}

export async function reactivatePlan(id: string) {
  return prisma.plan.update({
    where: { id },
    data: { isActive: true },
    include: {
      _count: {
        select: { subscriptions: true },
      },
    },
  });
}
