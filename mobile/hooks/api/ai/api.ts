import EventSource from "react-native-sse";
import { getToken } from "../client";
import { apiClient } from "../client";

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface ChatSession {
  id: string;
  title: string | null;
  role: string;
  childId: string | null;
  messageCount: number;
  lastMessage: string | null;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: "user" | "assistant" | "system";
  content: string;
  tokens: number | null;
  createdAt: string;
}

export interface ChatSessionDetail {
  id: string;
  userId: string;
  title: string | null;
  role: string;
  childId: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface AIRoleConfig {
  role: string;
  welcomeMessage: string;
  quickPrompts: Array<{
    id: string;
    text: string;
    icon: string;
    requiresContext?: boolean;
    contextType?: string;
  }>;
  capabilities: Record<string, boolean>;
}

export interface ChatInput {
  sessionId?: string;
  message: string;
  role: string;
  context?: {
    childId?: string;
    childData?: Record<string, unknown>;
    subjectId?: string;
  };
}

export interface ChatResponse {
  sessionId: string;
  reply: string;
  tokens: number | null;
}

// ─── SSE streaming chat (react-native-sse) ──────────────────────────────────

export async function streamChat(
  input: ChatInput,
  onChunk: (text: string) => void,
  onDone: (result: { sessionId: string; fullMessage: string }) => void,
  onError: (error: string) => void,
): Promise<{ abort: () => void }> {
  const token = await getToken();

  const es = new EventSource(`${BASE_URL}/ai/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(input),
  });

  es.addEventListener("message", (event) => {
    if (!event.data) return;
    try {
      const data = JSON.parse(event.data);
      if (data.type === "chunk") {
        onChunk(data.content);
      } else if (data.type === "done") {
        onDone({
          sessionId: data.sessionId,
          fullMessage: data.fullMessage,
        });
        es.close();
      } else if (data.type === "error") {
        onError(data.message);
        es.close();
      }
    } catch {
      // skip malformed JSON
    }
  });

  es.addEventListener("error", (event) => {
    if (event.type === "error") {
      onError(event.message || "Connection error");
    }
    es.close();
  });

  return { abort: () => es.close() };
}

// ─── REST API calls ─────────────────────────────────────────────────────────

export const aiApi = {
  chat: (input: ChatInput) => apiClient.post<ChatResponse>("/ai/chat", input),

  getConfig: (role: string) =>
    apiClient.get<AIRoleConfig>(`/ai/config/${role}`),

  createSession: (body: { role: string; childId?: string; title?: string }) =>
    apiClient.post<ChatSessionDetail>("/ai/sessions", body),

  listSessions: (role: string, page = 1, limit = 20) =>
    apiClient.get<ChatSession[]>(
      `/ai/sessions?role=${role}&page=${page}&limit=${limit}`,
    ),

  getSession: (sessionId: string) =>
    apiClient.get<ChatSessionDetail>(`/ai/sessions/${sessionId}`),

  deleteSession: (sessionId: string) =>
    apiClient.del<{ deleted: boolean }>(`/ai/sessions/${sessionId}`),
};
