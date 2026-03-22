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

// ─── SSE streaming chat ─────────────────────────────────────────────────────

export async function streamChat(
  input: ChatInput,
  onChunk: (text: string) => void,
  onDone: (result: { sessionId: string; fullMessage: string }) => void,
  onError: (error: string) => void,
): Promise<AbortController> {
  const controller = new AbortController();
  const token = await getToken();

  try {
    const res = await fetch(`${BASE_URL}/ai/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(input),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errorJson = await res.json().catch(() => null);
      onError(errorJson?.error?.message || `Request failed: ${res.status}`);
      return controller;
    }

    const reader = res.body?.getReader();
    if (!reader) {
      onError("Streaming not supported");
      return controller;
    }

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data: ")) continue;

        try {
          const data = JSON.parse(trimmed.slice(6));
          if (data.type === "chunk") {
            onChunk(data.content);
          } else if (data.type === "done") {
            onDone({
              sessionId: data.sessionId,
              fullMessage: data.fullMessage,
            });
          } else if (data.type === "error") {
            onError(data.message);
          }
        } catch {
          // skip malformed JSON
        }
      }
    }
  } catch (err: any) {
    if (err.name !== "AbortError") {
      onError(err.message || "Connection error");
    }
  }

  return controller;
}

// ─── REST API calls ─────────────────────────────────────────────────────────

export const aiApi = {
  chat: (input: ChatInput) =>
    apiClient.post<ChatResponse>("/ai/chat", input),

  getConfig: (role: string) =>
    apiClient.get<AIRoleConfig>(`/ai/config/${role}`),

  createSession: (body: { role: string; childId?: string; title?: string }) =>
    apiClient.post<ChatSessionDetail>("/ai/sessions", body),

  listSessions: (page = 1, limit = 20) =>
    apiClient.get<ChatSession[]>(`/ai/sessions?page=${page}&limit=${limit}`),

  getSession: (sessionId: string) =>
    apiClient.get<ChatSessionDetail>(`/ai/sessions/${sessionId}`),

  deleteSession: (sessionId: string) =>
    apiClient.del<{ deleted: boolean }>(`/ai/sessions/${sessionId}`),
};
