import { apiClient } from "../client";

export interface LessonMaterial {
  id: string;
  lessonId: string;
  title: string;
  resourceId: string | null;
  locked: boolean;
}

export interface Lesson {
  id: string;
  userId: string;
  subjectId: string;
  seriesId: string | null;
  title: string;
  description: string | null;
  grade: string | null;
  orderInSeries: number | null;
  createdAt: string;
  materials: LessonMaterial[];
}

export interface LessonSeries {
  id: string;
  tutorId: string;
  subjectId: string;
  title: string;
  description: string | null;
  createdAt: string;
  lessons: Lesson[];
}

export interface LessonUsage {
  calendarEventCount: number;
}

export interface CreateLessonPayload {
  subjectId: string;
  title: string;
  description?: string;
  grade?: string;
  materials?: Array<{ title: string; resourceId?: string }>;
}

export type UpdateLessonPayload = Partial<CreateLessonPayload>;

export const lessonsApi = {
  listSeriesByTutor: (tutorId: string) =>
    apiClient.get<LessonSeries[]>(`/tutors/${tutorId}/lessons`),
  getSeries: (id: string) =>
    apiClient.get<LessonSeries>(`/lesson-series/${id}`),
  getLesson: (id: string) => apiClient.get<Lesson>(`/lessons/${id}`),
  listAll: (filters?: {
    userId?: string;
    subjectId?: string;
    grade?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters?.userId) params.set("userId", filters.userId);
    if (filters?.subjectId) params.set("subjectId", filters.subjectId);
    if (filters?.grade) params.set("grade", filters.grade);
    const qs = params.toString();
    return apiClient.get<Lesson[]>(`/lessons${qs ? `?${qs}` : ""}`);
  },
  listMyLessons: () => apiClient.get<Lesson[]>("/lessons/my"),
  createLesson: (data: CreateLessonPayload) =>
    apiClient.post<Lesson>("/lessons", data),
  updateLesson: (id: string, data: UpdateLessonPayload) =>
    apiClient.put<Lesson>(`/lessons/${id}`, data),
  deleteLesson: (id: string) => apiClient.del(`/lessons/${id}`),
  getLessonUsage: (id: string) =>
    apiClient.get<LessonUsage>(`/lessons/${id}/usage`),
};
