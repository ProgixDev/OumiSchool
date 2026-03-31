import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";
import { TutorApprovalStatus } from "../../shared/constants/enums";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const tutorPublicInclude = {
  user: true,
  availability: {
    where: { isActive: true },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  },
} satisfies Prisma.TutorInclude;

const tutorSelfInclude = {
  user: true,
  availability: {
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  },
} satisfies Prisma.TutorInclude;

export function findAllApproved(
  filters: { subject?: string; minRating?: number; maxPrice?: number } = {},
  db: DbClient = prisma,
) {
  const where: Prisma.TutorWhereInput = {
    approvalStatus: TutorApprovalStatus.APPROVED,
    user: { status: "ACTIVE" },
  };

  if (filters.subject) {
    where.subjects = { has: filters.subject };
  }
  if (typeof filters.minRating === "number") {
    where.rating = { gte: filters.minRating };
  }
  if (typeof filters.maxPrice === "number") {
    where.hourlyRate = { lte: filters.maxPrice };
  }

  return db.tutor.findMany({
    where,
    include: tutorPublicInclude,
    orderBy: { rating: "desc" },
  });
}

export function findAvailabilityByTutorId(
  tutorId: string,
  db: DbClient = prisma,
) {
  return db.availabilitySlot.findMany({
    where: { tutorId },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
}

export function findActiveAvailabilityByTutorId(
  tutorId: string,
  db: DbClient = prisma,
) {
  return db.availabilitySlot.findMany({
    where: { tutorId, isActive: true },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
}

export function findTutorStudents(tutorId: string, db: DbClient = prisma) {
  return db.session.findMany({
    where: {
      tutorId,
      status: { in: ["REQUESTED", "ACCEPTED", "SCHEDULED", "COMPLETED"] },
    },
    select: {
      child: true,
      parent: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          user: { select: { email: true } },
        },
      },
      subjectId: true,
      startTime: true,
      status: true,
    },
    orderBy: { startTime: "desc" },
  });
}

export function findTutorById(id: string, db: DbClient = prisma) {
  return db.tutor.findUnique({ where: { id }, include: tutorPublicInclude });
}

export function findTutorByUserId(userId: string, db: DbClient = prisma) {
  return db.tutor.findUnique({
    where: { userId },
    include: tutorSelfInclude,
  });
}

export function updateTutorByUserId(
  userId: string,
  data: Prisma.TutorUpdateInput,
  db: DbClient = prisma,
) {
  return db.tutor.update({
    where: { userId },
    data,
    include: tutorSelfInclude,
  });
}

export function findTutorAvailabilityById(id: string, db: DbClient = prisma) {
  return db.availabilitySlot.findUnique({ where: { id } });
}

export function findOverlappingAvailability(
  tutorId: string,
  dayOfWeek: number,
  startTime: string,
  endTime: string,
  excludeId?: string,
  db: DbClient = prisma,
) {
  return db.availabilitySlot.findMany({
    where: {
      tutorId,
      dayOfWeek,
      isActive: true,
      id: excludeId ? { not: excludeId } : undefined,
      startTime: { lt: endTime },
      endTime: { gt: startTime },
    },
  });
}

export function createAvailabilitySlot(
  data: Prisma.AvailabilitySlotUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.availabilitySlot.create({ data });
}

export function updateAvailabilitySlot(
  id: string,
  data: Prisma.AvailabilitySlotUpdateInput,
  db: DbClient = prisma,
) {
  return db.availabilitySlot.update({ where: { id }, data });
}

export function deleteAvailabilitySlot(id: string, db: DbClient = prisma) {
  return db.availabilitySlot.delete({ where: { id } });
}

export function findTutorSessions(tutorId: string, db: DbClient = prisma) {
  return db.session.findMany({
    where: {
      tutorId,
      status: {
        in: ["REQUESTED", "ACCEPTED", "PENDING_PAYMENT", "SCHEDULED"],
      },
    },
    include: {
      child: true,
      parent: {
        include: { user: true },
      },
      revenue: true,
    },
    orderBy: { startTime: "desc" },
  });
}
