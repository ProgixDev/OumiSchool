import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import { TutorApprovalStatus } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./tutors.repo";
import * as sessionsRepo from "../sessions/sessions.repo";
import { deletePreviousAvatar } from "../../shared/storage/supabase-storage";
import {
  AvailabilitySlotInput,
  ListTutorsQuery,
  TutorPublicProfile,
  UpdateTutorProfileInput,
} from "./tutors.types";

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function validateTimeRange(startTime: string, endTime: string): void {
  if (minutes(startTime) >= minutes(endTime)) {
    throw new ValidationError("Availability startTime must be before endTime");
  }
}

function startOfWeekUTC(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  const day = d.getUTCDay();
  const diff = (day + 6) % 7; // Monday-based week
  d.setUTCDate(d.getUTCDate() - diff);
  return d;
}

function buildWeeklyAvailability(
  slots: Array<{ dayOfWeek: number; startTime: string; endTime: string }>,
  weekStartDate: Date,
) {
  return Array.from({ length: 7 }).map((_, i) => {
    const date = new Date(weekStartDate);
    date.setUTCDate(weekStartDate.getUTCDate() + i);
    const dayOfWeek = date.getUTCDay();
    const daySlots = slots
      .filter((slot) => slot.dayOfWeek === dayOfWeek)
      .map((slot) => ({ startTime: slot.startTime, endTime: slot.endTime }));
    return {
      date: date.toISOString().slice(0, 10),
      dayOfWeek,
      slots: daySlots,
    };
  });
}

function buildMonthlyAvailability(
  slots: Array<{ dayOfWeek: number; startTime: string; endTime: string }>,
  monthToken?: string,
) {
  const now = new Date();
  const [year, monthIndex] = monthToken
    ? monthToken.split("-").map(Number)
    : [now.getUTCFullYear(), now.getUTCMonth() + 1];
  const first = new Date(Date.UTC(year, monthIndex - 1, 1));
  const last = new Date(Date.UTC(year, monthIndex, 0));
  const daysInMonth = last.getUTCDate();

  return Array.from({ length: daysInMonth }).map((_, i) => {
    const date = new Date(first);
    date.setUTCDate(first.getUTCDate() + i);
    const dayOfWeek = date.getUTCDay();
    const daySlots = slots
      .filter((slot) => slot.dayOfWeek === dayOfWeek)
      .map((slot) => ({ startTime: slot.startTime, endTime: slot.endTime }));
    return {
      date: date.toISOString().slice(0, 10),
      dayOfWeek,
      slots: daySlots,
    };
  });
}

async function requireTutorByUserId(
  userId: string,
): Promise<TutorPublicProfile> {
  const tutor = await repo.findTutorByUserId(userId);
  if (!tutor) {
    throw new NotFoundError("Tutor profile not found");
  }

  if (tutor.user.status !== "ACTIVE") {
    throw new ForbiddenError("Inactive tutor account");
  }

  return tutor;
}

async function ensureNoAvailabilityOverlap(
  tutorId: string,
  dayOfWeek: number,
  startTime: string,
  endTime: string,
  excludeId?: string,
): Promise<void> {
  const overlaps = await repo.findOverlappingAvailability(
    tutorId,
    dayOfWeek,
    startTime,
    endTime,
    excludeId,
  );

  if (overlaps.length > 0) {
    throw new ValidationError("Availability slot overlaps an existing slot");
  }
}

export async function listPublicTutors(
  filters: ListTutorsQuery = {},
): Promise<TutorPublicProfile[]> {
  return repo.findAllApproved(filters);
}

export async function getTutorAvailability(id: string) {
  const tutor = await repo.findTutorById(id);
  if (
    !tutor ||
    tutor.approvalStatus !== TutorApprovalStatus.APPROVED ||
    tutor.user.status !== "ACTIVE"
  ) {
    throw new NotFoundError("Tutor not found");
  }
  return repo.findActiveAvailabilityByTutorId(id);
}

export async function getTutorAvailabilityWeekly(
  id: string,
  query: { weekStart?: string } = {},
) {
  const slots = await getTutorAvailability(id);
  const weekStart = query.weekStart
    ? new Date(query.weekStart)
    : startOfWeekUTC(new Date());
  return {
    weekStart: startOfWeekUTC(weekStart).toISOString(),
    days: buildWeeklyAvailability(slots, startOfWeekUTC(weekStart)),
  };
}

export async function getTutorAvailabilityMonthly(
  id: string,
  query: { month?: string } = {},
) {
  const slots = await getTutorAvailability(id);
  return {
    month: query.month ?? new Date().toISOString().slice(0, 7),
    days: buildMonthlyAvailability(slots, query.month),
  };
}

export async function listTutorStudents(userId: string) {
  const tutor = await requireTutorByUserId(userId);
  const sessions = await repo.findTutorStudents(tutor.id);
  const subjectIds = Array.from(
    new Set(sessions.map((session) => session.subjectId).filter(Boolean)),
  ) as string[];
  const subjects = subjectIds.length
    ? await prisma.subject.findMany({
        where: { id: { in: subjectIds } },
        select: { id: true, name: true, color: true, icon: true },
      })
    : [];
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));

  type StudentAggregate = {
    child: (typeof sessions)[number]["child"];
    parent: (typeof sessions)[number]["parent"];
    sessionsTotal: number;
    nextSessionAt: Date | null;
    primarySubjectId: string | null;
    primarySubjectName: string | null;
    primarySubjectColor: string | null;
  };

  const now = Date.now();
  const byChild = new Map<string, StudentAggregate>();
  for (const session of sessions) {
    const existing = byChild.get(session.child.id);
    const sessionTs = session.startTime.getTime();
    const subjectInfo = session.subjectId
      ? subjectById.get(session.subjectId)
      : null;

    if (!existing) {
      byChild.set(session.child.id, {
        child: session.child,
        parent: session.parent,
        sessionsTotal: 1,
        nextSessionAt: sessionTs > now ? session.startTime : null,
        primarySubjectId: subjectInfo?.id ?? null,
        primarySubjectName: subjectInfo?.name ?? null,
        primarySubjectColor: subjectInfo?.color ?? null,
      });
      continue;
    }

    existing.sessionsTotal += 1;
    if (
      sessionTs > now &&
      (!existing.nextSessionAt || sessionTs < existing.nextSessionAt.getTime())
    ) {
      existing.nextSessionAt = session.startTime;
    }
    if (!existing.primarySubjectId && subjectInfo) {
      existing.primarySubjectId = subjectInfo.id;
      existing.primarySubjectName = subjectInfo.name;
      existing.primarySubjectColor = subjectInfo.color;
    }
  }

  return Array.from(byChild.values()).map((entry) => ({
    child: entry.child,
    parent: entry.parent,
    sessionsTotal: entry.sessionsTotal,
    nextSessionAt: entry.nextSessionAt,
    progressScore: entry.child.avgScore,
    attendanceRate: entry.child.attendanceRate,
    primarySubject: entry.primarySubjectId
      ? {
          id: entry.primarySubjectId,
          name: entry.primarySubjectName ?? "Matière",
          color: entry.primarySubjectColor ?? "#6366F1",
        }
      : null,
  }));
}

export async function getTutorProfile(id: string): Promise<TutorPublicProfile> {
  const tutor = await repo.findTutorById(id);
  if (!tutor) {
    throw new NotFoundError("Tutor not found");
  }

  if (
    tutor.approvalStatus !== TutorApprovalStatus.APPROVED ||
    tutor.user.status !== "ACTIVE"
  ) {
    throw new ForbiddenError("Tutor is not publicly available");
  }

  return tutor;
}

export async function updateTutorProfile(
  userId: string,
  data: UpdateTutorProfileInput,
): Promise<TutorPublicProfile> {
  await requireTutorByUserId(userId);

  if (typeof data.hourlyRate === "number" && data.hourlyRate <= 0) {
    throw new ValidationError("hourlyRate must be positive");
  }

  return repo.updateTutorByUserId(userId, {
    bio: data.bio,
    hourlyRate: data.hourlyRate,
    sessionPricing: data.sessionPricing ?? undefined,
    subjects: data.subjects,
    languages: data.languages,
    location: data.location,
    experience: data.experience,
    qualifications: data.qualifications,
  });
}

export async function updateTutorAvatar(
  userId: string,
  avatarUrl: string,
): Promise<TutorPublicProfile> {
  const tutor = await requireTutorByUserId(userId);
  const previous = tutor.avatarUrl;
  const updated = await repo.updateTutorByUserId(userId, { avatarUrl });
  await deletePreviousAvatar(previous);
  return updated;
}

export async function addAvailabilitySlot(
  userId: string,
  data: AvailabilitySlotInput,
) {
  const tutor = await requireTutorByUserId(userId);
  validateTimeRange(data.startTime, data.endTime);
  await ensureNoAvailabilityOverlap(
    tutor.id,
    data.dayOfWeek,
    data.startTime,
    data.endTime,
  );

  return repo.createAvailabilitySlot({
    tutorId: tutor.id,
    dayOfWeek: data.dayOfWeek,
    startTime: data.startTime,
    endTime: data.endTime,
  });
}

export async function updateAvailabilitySlot(
  userId: string,
  slotId: string,
  data: AvailabilitySlotInput,
) {
  const tutor = await requireTutorByUserId(userId);
  const slot = await repo.findTutorAvailabilityById(slotId);
  if (!slot || slot.tutorId !== tutor.id) {
    throw new NotFoundError("Availability slot not found");
  }

  validateTimeRange(data.startTime, data.endTime);
  await ensureNoAvailabilityOverlap(
    tutor.id,
    data.dayOfWeek,
    data.startTime,
    data.endTime,
    slotId,
  );

  return repo.updateAvailabilitySlot(slotId, {
    dayOfWeek: data.dayOfWeek,
    startTime: data.startTime,
    endTime: data.endTime,
  });
}

export async function removeAvailabilitySlot(
  userId: string,
  slotId: string,
): Promise<void> {
  const tutor = await requireTutorByUserId(userId);
  const slot = await repo.findTutorAvailabilityById(slotId);
  if (!slot || slot.tutorId !== tutor.id) {
    throw new NotFoundError("Availability slot not found");
  }

  await repo.deleteAvailabilitySlot(slotId);
}

export async function getMyAvailability(userId: string) {
  const tutor = await requireTutorByUserId(userId);
  return repo.findAvailabilityByTutorId(tutor.id);
}

export async function getMyAvailabilityWeekly(
  userId: string,
  query: { weekStart?: string } = {},
) {
  const tutor = await requireTutorByUserId(userId);
  const slots = await repo.findActiveAvailabilityByTutorId(tutor.id);
  const weekStart = query.weekStart
    ? new Date(query.weekStart)
    : startOfWeekUTC(new Date());
  return {
    weekStart: startOfWeekUTC(weekStart).toISOString(),
    days: buildWeeklyAvailability(slots, startOfWeekUTC(weekStart)),
  };
}

export async function getMyAvailabilityMonthly(
  userId: string,
  query: { month?: string } = {},
) {
  const tutor = await requireTutorByUserId(userId);
  const slots = await repo.findActiveAvailabilityByTutorId(tutor.id);
  return {
    month: query.month ?? new Date().toISOString().slice(0, 7),
    days: buildMonthlyAvailability(slots, query.month),
  };
}

export async function toggleAvailabilitySlot(userId: string, slotId: string) {
  const tutor = await requireTutorByUserId(userId);
  const slot = await repo.findTutorAvailabilityById(slotId);
  if (!slot || slot.tutorId !== tutor.id) {
    throw new NotFoundError("Availability slot not found");
  }

  if (!slot.isActive) {
    await ensureNoAvailabilityOverlap(
      tutor.id,
      slot.dayOfWeek,
      slot.startTime,
      slot.endTime,
      slotId,
    );
  }

  return repo.updateAvailabilitySlot(slotId, { isActive: !slot.isActive });
}

export async function listTutorSessions(userId: string) {
  const tutor = await requireTutorByUserId(userId);
  const sessions = await repo.findTutorSessions(tutor.id);
  const subjectIds = Array.from(
    new Set(sessions.map((session) => session.subjectId).filter(Boolean)),
  ) as string[];
  const subjects = subjectIds.length
    ? await prisma.subject.findMany({
        where: { id: { in: subjectIds } },
        select: { id: true, name: true, color: true, icon: true },
      })
    : [];
  const byId = new Map(subjects.map((subject) => [subject.id, subject]));

  return sessions.map((session) => ({
    ...session,
    subject: session.subjectId ? (byId.get(session.subjectId) ?? null) : null,
  }));
}

export async function getTutorEarnings(userId: string): Promise<{
  total: number;
  thisMonth: number;
  totalGross: number;
  totalCommission: number;
  totalNet: number;
  sessionCount: number;
}> {
  const tutor = await requireTutorByUserId(userId);
  const aggregate = await prisma.revenue.aggregate({
    where: { tutorId: tutor.id },
    _sum: { gross: true, commission: true, net: true },
    _count: { _all: true },
  });

  // Calculate this month's earnings
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthAggregate = await prisma.revenue.aggregate({
    where: {
      tutorId: tutor.id,
      createdAt: { gte: monthStart },
    },
    _sum: { net: true },
  });

  return {
    total: aggregate._sum.net ?? 0,
    thisMonth: monthAggregate._sum.net ?? 0,
    totalGross: aggregate._sum.gross ?? 0,
    totalCommission: aggregate._sum.commission ?? 0,
    totalNet: aggregate._sum.net ?? 0,
    sessionCount: aggregate._count._all,
  };
}

export async function getMe(userId: string) {
  const tutor = await prisma.tutor.findUnique({
    where: { userId },
    include: { user: { select: { email: true } } },
  });
  if (!tutor) {
    throw new NotFoundError("Tutor not found");
  }
  return tutor;
}

export async function listMyResources(userId: string) {
  const resources = await prisma.resource.findMany({
    where: {
      uploaderId: userId,
      deletedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  return resources;
}

export async function getTutorBookedSlots(
  tutorId: string,
  from: string,
  to: string,
) {
  const tutor = await repo.findTutorById(tutorId);
  if (!tutor) {
    throw new NotFoundError("Tutor not found");
  }

  const slots = await sessionsRepo.findBookedSlots(
    tutorId,
    new Date(from),
    new Date(to),
  );

  return slots.map((s) => ({
    startTime: s.startTime.toISOString(),
    endTime: s.endTime.toISOString(),
  }));
}
