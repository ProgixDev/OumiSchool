import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { aiApi } from "./api";
import { aiKeys } from "./keys";
import { useAppSelector } from "@/store/hooks";

export function useAIConfig(role: string) {
  return useQuery({
    queryKey: aiKeys.config(role),
    queryFn: () => aiApi.getConfig(role),
    enabled: !!role,
    staleTime: 5 * 60 * 1000, // config rarely changes
  });
}

export function useChatSessions(role: string, page = 1, limit = 20) {
  const userId = useAppSelector((s) => s.auth.user?.id);
  return useQuery({
    queryKey: [...aiKeys.sessions(userId), { role, page, limit }],
    queryFn: () => aiApi.listSessions(role, page, limit),
    enabled: !!role && !!userId,
  });
}

export function useChatSession(sessionId: string) {
  return useQuery({
    queryKey: aiKeys.session(sessionId),
    queryFn: () => aiApi.getSession(sessionId),
    enabled: !!sessionId,
  });
}

export function useDeleteChatSession() {
  const qc = useQueryClient();
  const userId = useAppSelector((s) => s.auth.user?.id);
  return useMutation({
    mutationFn: (sessionId: string) => aiApi.deleteSession(sessionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiKeys.sessions(userId) });
    },
  });
}

export function useSendMessage() {
  const qc = useQueryClient();
  const userId = useAppSelector((s) => s.auth.user?.id);
  return useMutation({
    mutationFn: aiApi.chat,
    onSuccess: (_, variables) => {
      if (variables.sessionId) {
        qc.invalidateQueries({
          queryKey: aiKeys.session(variables.sessionId),
        });
      }
      qc.invalidateQueries({ queryKey: aiKeys.sessions(userId) });
    },
  });
}
