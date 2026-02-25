import { z } from "zod";

export const AIChatMessageSchema = z.object({
  id: z.string(),
  type: z.enum(["user", "ai"]),
  content: z.string(),
  timestamp: z.string(),
});

export const AIContextSchema = z
  .object({
    childId: z.string().optional(),
    childData: z.record(z.unknown()).optional(), // full child object from mobile store
    subjectId: z.string().optional(),
  })
  .optional();

export const AIChatSchema = z.object({
  messages: z.array(AIChatMessageSchema).min(1),
  role: z.enum(["child", "parent", "tutor"]),
  context: AIContextSchema,
});

export type AIChatInput = z.infer<typeof AIChatSchema>;

// Role config returned by GET /ai/config/:role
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
