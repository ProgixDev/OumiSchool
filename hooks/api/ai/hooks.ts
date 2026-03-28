import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { aiApi } from "./api";
import { aiKeys } from "./keys";

export function useAIConfig(role: string) {
  return useQuery({
    queryKey: aiKeys.config(role),
    queryFn: () => aiApi.getConfig(role),
    enabled: !!role,
    staleTime: 5 * 60 * 1000, // config rarely changes
  });
}

export function useChatSessions(role: string, page = 1, limit = 20) {
  return useQuery({
    queryKey: [...aiKeys.sessions(), { role, page, limit }],
    queryFn: () => aiApi.listSessions(role, page, limit),
    enabled: !!role,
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
  return useMutation({
    mutationFn: (sessionId: string) => aiApi.deleteSession(sessionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiKeys.sessions() });
    },
  });
}

export function useSendMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: aiApi.chat,
    onSuccess: (_, variables) => {
      if (variables.sessionId) {
        qc.invalidateQueries({
          queryKey: aiKeys.session(variables.sessionId),
        });
      }
      qc.invalidateQueries({ queryKey: aiKeys.sessions() });
    },
  });
}
