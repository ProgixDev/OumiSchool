import { z } from "zod";

// ─── Chat message (from mobile) ─────────────────────────────────────────────
export const AIChatMessageSchema = z.object({
  id: z.string(),
  type: z.enum(["user", "ai"]),
  content: z.string().min(1).max(10000),
  timestamp: z.string(),
});

// ─── Context sent by mobile ─────────────────────────────────────────────────
export const AIContextSchema = z
  .object({
    childId: z.string().optional(),
    childData: z.record(z.unknown()).optional(),
    subjectId: z.string().optional(),
  })
  .optional();

// ─── POST /ai/chat  (send message to a session) ────────────────────────────
export const AIChatSchema = z.object({
  sessionId: z.string().uuid().optional(), // omit to auto-create session
  message: z.string().min(1).max(10000),
  role: z.enum(["child", "parent", "tutor"]),
  context: AIContextSchema,
});
export type AIChatInput = z.infer<typeof AIChatSchema>;

// ─── POST /ai/sessions  (create a new session) ─────────────────────────────
export const CreateSessionSchema = z.object({
  role: z.enum(["child", "parent", "tutor"]),
  childId: z.string().uuid().optional(),
  title: z.string().max(200).optional(),
});
export type CreateSessionInput = z.infer<typeof CreateSessionSchema>;

// ─── Role config returned by GET /ai/config/:role ───────────────────────────
export interface AIRoleConfig {
  role: string;
  welcomeMessage: string;
  systemPrompt: string;
  quickPrompts: Array<{
    id: string;
    text: string;
    icon: string;
    requiresContext?: boolean;
    contextType?: string;
  }>;
  capabilities: {
    canAccessChildData: boolean;
    canAccessPerformanceData: boolean;
    canAccessSubjects: boolean;
    canGenerateMaterials: boolean;
    canAnswerSubjectQuestions: boolean;
    canProvideRecommendations: boolean;
  };
}
