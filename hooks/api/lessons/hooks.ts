import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { lessonsApi } from "./api";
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

export function useLesson(id: string) {
  return useQuery({
    queryKey: lessonKeys.detail(id),
    queryFn: () => lessonsApi.getLesson(id),
    enabled: !!id,
  });
}

export function useAllLessons(filters?: {
  tutorId?: string;
  subjectId?: string;
}) {
  return useQuery({
    queryKey: lessonKeys.listAll(filters),
    queryFn: () => lessonsApi.listAll(filters),
  });
}

export function useChildLessons(childId: string) {
  return useQuery({
    queryKey: lessonKeys.childAssignments(childId),
    queryFn: () => lessonsApi.listChildLessons(childId),
    enabled: !!childId,
  });
}

export function useAssignLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      childId,
      lessonIds,
    }: {
      childId: string;
      lessonIds: string[];
    }) =>
      Promise.all(
        lessonIds.map((lessonId) => lessonsApi.assignLesson(childId, lessonId)),
      ),
    onSuccess: (_data, { childId }) => {
      queryClient.invalidateQueries({
        queryKey: lessonKeys.childAssignments(childId),
      });
    },
  });
}

export function useRemoveLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      childId,
      lessonId,
    }: {
      childId: string;
      lessonId: string;
    }) => lessonsApi.removeLesson(childId, lessonId),
    onSuccess: (_data, { childId }) => {
      queryClient.invalidateQueries({
        queryKey: lessonKeys.childAssignments(childId),
      });
    },
  });
}

export function useMyAssignedLessons() {
  return useQuery({
    queryKey: lessonKeys.myAssignments(),
    queryFn: () => lessonsApi.getMyAssignedLessons(),
  });
}
