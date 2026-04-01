import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { UserRole } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import { resolveChildId } from "../../shared/utils/resolveChildId";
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

// ─── Resource include shape ───────────────────────────────────────────────────

const resourceInclude = {
  resources: {
    include: {
      resource: {
        select: {
          id: true,
          title: true,
          type: true,
          fileUrl: true,
          subject: true,
        },
      },
    },
  },
};

// ─── Service ─────────────────────────────────────────────────────────────────

export async function getCalendarEvents(
  userId: string,
  role: string,
  query: CalendarEventsQuery,
) {
  const childId = await resolveChildId(userId, role, query.childId);

  if (childId) {
    await assertCanAccessChild(userId, role, childId);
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

  const [sessions, events] = await Promise.all([
    prisma.session.findMany({
      where: {
        ...(childId ? { childId } : {}),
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
    }),
    prisma.calendarEvent.findMany({
      where: {
        ...(childId ? { childId } : {}),
        ...timeFilter,
      },
      include: resourceInclude,
      orderBy: { startTime: "asc" },
    }),
  ]);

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
    resources: [],
  }));

  const manualEvents = events.map((e) => ({
    id: e.id,
    type: e.type as "event" | "self_directed",
    title: e.title,
    subjectId: e.subjectId,
    mode: null,
    startTime: e.startTime,
    endTime: e.endTime,
    status: null,
    tutorName: null,
    color: e.color,
    completed: e.completed,
    allDay: e.allDay,
    description: e.description,
    resources: e.resources.map((r) => r.resource),
  }));

  return [...sessionEvents, ...manualEvents].sort(
    (a, b) => a.startTime.getTime() - b.startTime.getTime(),
  );
}

export async function getCalendarEvent(
  userId: string,
  role: string,
  id: string,
) {
  const event = await prisma.calendarEvent.findUnique({
    where: { id },
    include: resourceInclude,
  });
  if (!event) throw new NotFoundError("Calendar event not found");
  await assertCanAccessChild(userId, role, event.childId);
  return {
    ...event,
    resources: event.resources.map((r) => r.resource),
  };
}

export async function createCalendarEvent(
  userId: string,
  role: string,
  data: CreateCalendarEventInput,
) {
  await assertCanAccessChild(userId, role, data.childId);

  const resourceIds = data.resourceIds ?? [];

  return prisma.$transaction(async (tx) => {
    const event = await tx.calendarEvent.create({
      data: {
        childId: data.childId,
        title: data.title,
        description: data.description,
        startTime: new Date(data.startTime),
        endTime: data.endTime ? new Date(data.endTime) : undefined,
        allDay: data.allDay,
        color: data.color,
        type: data.type,
        subjectId: data.subjectId,
      },
    });

    if (resourceIds.length > 0) {
      await tx.calendarEventResource.createMany({
        data: resourceIds.map((resourceId) => ({
          calendarEventId: event.id,
          resourceId,
        })),
      });
    }

    const resources =
      resourceIds.length > 0
        ? await tx.resource.findMany({
            where: { id: { in: resourceIds } },
            select: {
              id: true,
              title: true,
              type: true,
              fileUrl: true,
              subject: true,
            },
          })
        : [];

    return { ...event, resources };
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

  return prisma.$transaction(async (tx) => {
    const updated = await tx.calendarEvent.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        startTime: data.startTime ? new Date(data.startTime) : undefined,
        endTime: data.endTime ? new Date(data.endTime) : undefined,
        allDay: data.allDay,
        color: data.color,
        completed: data.completed,
        type: data.type,
        subjectId: data.subjectId,
      },
    });

    const resourceSelect = {
      id: true,
      title: true,
      type: true,
      fileUrl: true,
      subject: true,
    } as const;

    let resources: {
      id: string;
      title: string;
      type: string;
      fileUrl: string;
      subject: string;
    }[];

    if (data.resourceIds !== undefined) {
      await tx.calendarEventResource.deleteMany({
        where: { calendarEventId: id },
      });
      if (data.resourceIds.length > 0) {
        await tx.calendarEventResource.createMany({
          data: data.resourceIds.map((resourceId) => ({
            calendarEventId: id,
            resourceId,
          })),
        });
      }
      resources =
        data.resourceIds.length > 0
          ? await tx.resource.findMany({
              where: { id: { in: data.resourceIds } },
              select: resourceSelect,
            })
          : [];
    } else {
      const existing = await tx.calendarEventResource.findMany({
        where: { calendarEventId: id },
        include: { resource: { select: resourceSelect } },
      });
      resources = existing.map((r) => r.resource);
    }

    return { ...updated, resources };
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
