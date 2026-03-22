export const aiKeys = {
  all: ["ai"] as const,
  sessions: () => [...aiKeys.all, "sessions"] as const,
  session: (id: string) => [...aiKeys.all, "session", id] as const,
  config: (role: string) => [...aiKeys.all, "config", role] as const,
};
