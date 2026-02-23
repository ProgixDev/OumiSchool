import { ForbiddenError, NotFoundError, ValidationError } from "../../shared/errors/AppError";
import { TutorApprovalStatus } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./tutors.repo";
import { AvailabilitySlotInput, ListTutorsQuery, TutorPublicProfile, UpdateTutorProfileInput } from "./tutors.types";

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function validateTimeRange(startTime: string, endTime: string): void {
  if (minutes(startTime) >= minutes(endTime)) {
    throw new ValidationError("Availability startTime must be before endTime");
  }
}

async function requireTutorByUserId(userId: string): Promise<TutorPublicProfile> {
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
  excludeId?: string
): Promise<void> {
  const overlaps = await repo.findOverlappingAvailability(
    tutorId,
    dayOfWeek,
    startTime,
    endTime,
    excludeId
  );

  if (overlaps.length > 0) {
    throw new ValidationError("Availability slot overlaps an existing slot");
  }
}

export async function listPublicTutors(filters: ListTutorsQuery = {}): Promise<TutorPublicProfile[]> {
  return repo.findAllApproved(filters);
}

export async function getTutorAvailability(id: string) {
  const tutor = await repo.findTutorById(id);
  if (!tutor || tutor.approvalStatus !== TutorApprovalStatus.APPROVED || tutor.user.status !== "ACTIVE") {
    throw new NotFoundError("Tutor not found");
  }
  return repo.findAvailabilityByTutorId(id);
}

export async function listTutorStudents(userId: string) {
  const tutor = await requireTutorByUserId(userId);
  const sessions = await repo.findTutorStudents(tutor.id);

  // Dedupe by childId, keep most recent session info per child
  const seen = new Map<string, (typeof sessions)[number]>();
  for (const s of sessions) {
    if (!seen.has(s.child.id)) seen.set(s.child.id, s);
  }
  return Array.from(seen.values()).map((s) => ({
    child: s.child,
    parent: s.parent,
    subjectId: s.subjectId,
  }));
}

export async function getTutorProfile(id: string): Promise<TutorPublicProfile> {
  const tutor = await repo.findTutorById(id);
  if (!tutor) {
    throw new NotFoundError("Tutor not found");
  }

  if (tutor.approvalStatus !== TutorApprovalStatus.APPROVED || tutor.user.status !== "ACTIVE") {
    throw new ForbiddenError("Tutor is not publicly available");
  }

  return tutor;
}

export async function updateTutorProfile(
  userId: string,
  data: UpdateTutorProfileInput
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

export async function addAvailabilitySlot(
  userId: string,
  data: AvailabilitySlotInput
) {
  const tutor = await requireTutorByUserId(userId);
  validateTimeRange(data.startTime, data.endTime);
  await ensureNoAvailabilityOverlap(
    tutor.id,
    data.dayOfWeek,
    data.startTime,
    data.endTime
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
  data: AvailabilitySlotInput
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
    slotId
  );

  return repo.updateAvailabilitySlot(slotId, {
    dayOfWeek: data.dayOfWeek,
    startTime: data.startTime,
    endTime: data.endTime,
  });
}

export async function removeAvailabilitySlot(userId: string, slotId: string): Promise<void> {
  const tutor = await requireTutorByUserId(userId);
  const slot = await repo.findTutorAvailabilityById(slotId);
  if (!slot || slot.tutorId !== tutor.id) {
    throw new NotFoundError("Availability slot not found");
  }

  await repo.deleteAvailabilitySlot(slotId);
}

export async function listTutorSessions(userId: string) {
  const tutor = await requireTutorByUserId(userId);
  return repo.findTutorSessions(tutor.id);
}

export async function getTutorEarnings(userId: string): Promise<{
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

  return {
    totalGross: aggregate._sum.gross ?? 0,
    totalCommission: aggregate._sum.commission ?? 0,
    totalNet: aggregate._sum.net ?? 0,
    sessionCount: aggregate._count._all,
  };
}
