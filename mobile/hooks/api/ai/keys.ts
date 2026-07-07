export const aiKeys = {
  all: ["ai"] as const,
  sessions: (userId?: string) =>
    [...aiKeys.all, "sessions", userId ?? "anon"] as const,
  session: (id: string) => [...aiKeys.all, "session", id] as const,
  config: (role: string) => [...aiKeys.all, "config", role] as const,
};
