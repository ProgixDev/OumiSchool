import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { sessionApi, RequestSessionPayload } from "./api";
import { sessionKeys } from "./keys";
import { tutorKeys } from "../tutors/keys";

function invalidateSessionCaches(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: sessionKeys.all });
  qc.invalidateQueries({ queryKey: tutorKeys.mySessions() });
}

export function useSessions() {
  return useQuery({
    queryKey: sessionKeys.list(),
    queryFn: sessionApi.list,
  });
}

export function useSession(id: string) {
  return useQuery({
    queryKey: sessionKeys.detail(id),
    queryFn: () => sessionApi.detail(id),
    enabled: !!id,
  });
}

export function useRequestSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RequestSessionPayload) => sessionApi.request(body),
    onSuccess: () => {
      invalidateSessionCaches(qc);
    },
  });
}

export function useAcceptSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => sessionApi.accept(id),
    onSuccess: () => {
      invalidateSessionCaches(qc);
    },
  });
}

export function useRejectSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => sessionApi.reject(id),
    onSuccess: () => {
      invalidateSessionCaches(qc);
    },
  });
}

export function useScheduleSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => sessionApi.schedule(id),
    onSuccess: () => {
      invalidateSessionCaches(qc);
    },
  });
}

export function useCancelSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => sessionApi.cancel(id),
    onSuccess: () => {
      invalidateSessionCaches(qc);
    },
  });
}

export function useCompleteSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => sessionApi.complete(id),
    onSuccess: () => {
      invalidateSessionCaches(qc);
    },
  });
}

export function useAddMeetingLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, meetingLink }: { id: string; meetingLink: string }) =>
      sessionApi.addMeetingLink(id, meetingLink),
    onSuccess: () => {
      invalidateSessionCaches(qc);
    },
  });
}
