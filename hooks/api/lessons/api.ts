import { apiClient } from "../client";

export interface LessonMaterial {
  id: string;
  lessonId: string;
  title: string;
  soldSeparately: boolean;
  resourceId: string | null;
}

export interface Lesson {
  id: string;
  tutorId: string;
  subjectId: string;
  seriesId: string | null;
  title: string;
  description: string | null;
  duration: string | null;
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

export interface ChildLessonAssignment {
  id: string;
  childId: string;
  lessonId: string;
  assignedAt: string;
  lesson: Lesson & { series?: LessonSeries | null };
}

export const lessonsApi = {
  listSeriesByTutor: (tutorId: string) =>
    apiClient.get<LessonSeries[]>(`/tutors/${tutorId}/lessons`),
  getSeries: (id: string) =>
    apiClient.get<LessonSeries>(`/lesson-series/${id}`),
  getLesson: (id: string) => apiClient.get<Lesson>(`/lessons/${id}`),
  listAll: (filters?: { tutorId?: string; subjectId?: string }) => {
    const params = new URLSearchParams();
    if (filters?.tutorId) params.set("tutorId", filters.tutorId);
    if (filters?.subjectId) params.set("subjectId", filters.subjectId);
    const qs = params.toString();
    return apiClient.get<Lesson[]>(`/lessons${qs ? `?${qs}` : ""}`);
  },
  listChildLessons: (childId: string) =>
    apiClient.get<ChildLessonAssignment[]>(
      `/parents/children/${childId}/lessons`,
    ),
  assignLesson: (childId: string, lessonId: string) =>
    apiClient.post<ChildLessonAssignment>(
      `/parents/children/${childId}/lessons`,
      { lessonId },
    ),
  removeLesson: (childId: string, lessonId: string) =>
    apiClient.del(`/parents/children/${childId}/lessons/${lessonId}`),
  getMyAssignedLessons: () =>
    apiClient.get<ChildLessonAssignment[]>("/lessons/assigned"),
};
