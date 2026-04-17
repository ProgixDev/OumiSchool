export const lessonKeys = {
  all: ["lessons"] as const,
  series: () => [...lessonKeys.all, "series"] as const,
  seriesDetail: (id: string) => [...lessonKeys.all, "series", id] as const,
  byTutor: (tutorId: string) => [...lessonKeys.all, "tutor", tutorId] as const,
  detail: (id: string) => [...lessonKeys.all, "detail", id] as const,
  listAll: (filters?: {
    userId?: string;
    subjectId?: string;
    grade?: string;
  }) => [...lessonKeys.all, "list", filters ?? {}] as const,
  myLessons: () => [...lessonKeys.all, "my-lessons"] as const,
  usage: (id: string) => [...lessonKeys.all, "usage", id] as const,
};
