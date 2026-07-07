import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateLessonPayload, UpdateLessonPayload, lessonsApi } from "./api";
import { lessonKeys } from "./keys";

export function useTutorLessonSeries(tutorId: string) {
  return useQuery({
    queryKey: lessonKeys.byTutor(tutorId),
    queryFn: () => lessonsApi.listSeriesByTutor(tutorId),
    enabled: !!tutorId,
  });
}

export function useLessonSeries(id: string) {
  return useQuery({
    queryKey: lessonKeys.seriesDetail(id),
    queryFn: () => lessonsApi.getSeries(id),
    enabled: !!id,
  });
}

export function useLesson(id: string | undefined) {
  return useQuery({
    queryKey: lessonKeys.detail(id ?? ""),
    queryFn: () => lessonsApi.getLesson(id!),
    enabled: !!id,
  });
}

export function useAllLessons(filters?: {
  userId?: string;
  subjectId?: string;
  grade?: string;
}) {
  return useQuery({
    queryKey: lessonKeys.listAll(filters),
    queryFn: () => lessonsApi.listAll(filters),
  });
}

export function useMyLessons() {
  return useQuery({
    queryKey: lessonKeys.myLessons(),
    queryFn: () => lessonsApi.listMyLessons(),
  });
}

export function useLessonUsage(id: string | undefined) {
  return useQuery({
    queryKey: lessonKeys.usage(id ?? ""),
    queryFn: () => lessonsApi.getLessonUsage(id!),
    enabled: !!id,
  });
}

export function useCreateLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateLessonPayload) => lessonsApi.createLesson(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lessonKeys.myLessons() });
      queryClient.invalidateQueries({ queryKey: lessonKeys.all });
    },
  });
}

export function useUpdateLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateLessonPayload }) =>
      lessonsApi.updateLesson(id, data),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: lessonKeys.myLessons() });
      queryClient.invalidateQueries({ queryKey: lessonKeys.detail(id) });
    },
  });
}

export function useDeleteLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => lessonsApi.deleteLesson(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lessonKeys.myLessons() });
    },
  });
}
