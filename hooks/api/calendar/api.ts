import { apiClient } from "../client";

export interface CalendarEventResource {
  id: string;
  title: string;
  type: string;
  fileUrl: string;
  subject: string;
}

export interface CalendarEventLessonMaterial {
  id: string;
  lessonId: string;
  title: string;
  resourceId: string | null;
  locked: boolean;
}

export interface CalendarEventLesson {
  id: string;
  userId: string;
  subjectId: string;
  title: string;
  description: string | null;
  materials: CalendarEventLessonMaterial[];
}

export interface CalendarEvent {
  id: string;
  childId: string | null;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string | null;
  type: "session" | "event" | "self_directed";
  subjectId: string | null;
  color: string | null;
  completed: boolean;
  allDay: boolean;
  tutorName: string | null;
  lessonId?: string | null;
  lesson?: CalendarEventLesson | null;
  resources?: CalendarEventResource[];
}

export interface CreateCalendarEventPayload {
  childId: string;
  title: string;
  description?: string;
  startTime: string;
  endTime?: string;
  allDay?: boolean;
  color?: string;
  type?: "event" | "self_directed";
  subjectId?: string;
  lessonId?: string;
  resourceIds?: string[];
}

export interface UpdateCalendarEventPayload {
  title?: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  color?: string;
  completed?: boolean;
  type?: "event" | "self_directed";
  subjectId?: string;
  lessonId?: string | null;
  resourceIds?: string[];
}

export const calendarApi = {
  list: (params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return apiClient.get<CalendarEvent[]>(`/calendar/events${qs}`);
  },
  get: (id: string) => apiClient.get<CalendarEvent>(`/calendar/events/${id}`),
  create: (body: CreateCalendarEventPayload) =>
    apiClient.post<CalendarEvent>("/calendar/events", body),
  update: (id: string, body: UpdateCalendarEventPayload) =>
    apiClient.put<CalendarEvent>(`/calendar/events/${id}`, body),
  delete: (id: string) => apiClient.del<void>(`/calendar/events/${id}`),
};
