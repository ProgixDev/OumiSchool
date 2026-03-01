import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { UserRole } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import {
  CalendarEventsQuery,
  CreateCalendarEventInput,
  UpdateCalendarEventInput,
} from "./calendar.types";

// ─── Authorization ────────────────────────────────────────────────────────────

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
      where: { id: childId, userId },
    });
    if (!child) throw new ForbiddenError("Access denied");
    return;
  }

  throw new ForbiddenError("Not authorized");
}

// ─── Service ─────────────────────────────────────────────────────────────────

export async function getCalendarEvents(
  userId: string,
  role: string,
  query: CalendarEventsQuery,
) {
  if (query.childId) {
    await assertCanAccessChild(userId, role, query.childId);
  }

  const fromDate = query.from ? new Date(query.from) : undefined;
  const toDate = query.to ? new Date(query.to) : undefined;

  // Build time filter
  const timeFilter =
    fromDate || toDate
      ? {
          startTime: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {};

  // Fetch sessions as calendar events
  const sessions = await prisma.session.findMany({
    where: {
      ...(query.childId ? { childId: query.childId } : {}),
      ...timeFilter,
      status: { in: ["ACCEPTED", "SCHEDULED", "COMPLETED"] },
    },
    include: {
      tutor: {
        select: {
          firstName: true,
          lastName: true,
          user: { select: { email: true } },
        },
      },
      child: true,
    },
    orderBy: { startTime: "asc" },
  });

  // Fetch manual calendar events
  const events = await prisma.calendarEvent.findMany({
    where: {
      ...(query.childId ? { childId: query.childId } : {}),
      ...(fromDate || toDate
        ? {
            startTime: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {}),
    },
    orderBy: { startTime: "asc" },
  });

  const sessionEvents = sessions.map((s) => ({
    id: `session:${s.id}`,
    type: "session" as const,
    title: `Session — ${s.child.name}`,
    subjectId: s.subjectId,
    mode: s.mode,
    startTime: s.startTime,
    endTime: s.endTime,
    status: s.status,
    tutorName:
      `${s.tutor.firstName ?? ""} ${s.tutor.lastName ?? ""}`.trim() ||
      s.tutor.user.email,
    color: null,
    completed: s.status === "COMPLETED",
    allDay: false,
  }));

  const manualEvents = events.map((e) => ({
    id: e.id,
    type: "event" as const,
    title: e.title,
    subjectId: null,
    mode: null,
    startTime: e.startTime,
    endTime: e.endTime,
    status: null,
    tutorName: null,
    color: e.color,
    completed: e.completed,
    allDay: e.allDay,
    description: e.description,
  }));

  return [...sessionEvents, ...manualEvents].sort(
    (a, b) => a.startTime.getTime() - b.startTime.getTime(),
  );
}

export async function createCalendarEvent(
  userId: string,
  role: string,
  data: CreateCalendarEventInput,
) {
  await assertCanAccessChild(userId, role, data.childId);

  return prisma.calendarEvent.create({
    data: {
      childId: data.childId,
      title: data.title,
      description: data.description,
      startTime: new Date(data.startTime),
      endTime: data.endTime ? new Date(data.endTime) : undefined,
      allDay: data.allDay,
      color: data.color,
    },
  });
}

export async function updateCalendarEvent(
  userId: string,
  role: string,
  id: string,
  data: UpdateCalendarEventInput,
) {
  const event = await prisma.calendarEvent.findUnique({ where: { id } });
  if (!event) throw new NotFoundError("Calendar event not found");

  await assertCanAccessChild(userId, role, event.childId);

  return prisma.calendarEvent.update({
    where: { id },
    data: {
      title: data.title,
      description: data.description,
      startTime: data.startTime ? new Date(data.startTime) : undefined,
      endTime: data.endTime ? new Date(data.endTime) : undefined,
      allDay: data.allDay,
      color: data.color,
      completed: data.completed,
    },
  });
}

export async function deleteCalendarEvent(
  userId: string,
  role: string,
  id: string,
) {
  const event = await prisma.calendarEvent.findUnique({ where: { id } });
  if (!event) throw new NotFoundError("Calendar event not found");

  await assertCanAccessChild(userId, role, event.childId);
  await prisma.calendarEvent.delete({ where: { id } });
}
