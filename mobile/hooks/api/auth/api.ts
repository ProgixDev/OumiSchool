import { apiClient } from "../client";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  role: "PARENT" | "TUTOR";
  firstName: string;
  lastName: string;
}

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  parent?: {
    firstName: string;
    lastName: string;
    avatarUrl?: string | null;
  } | null;
  tutor?: {
    firstName?: string;
    lastName?: string;
    avatarUrl?: string | null;
  } | null;
  child?: {
    id: string;
    name: string;
    grade: string;
    avgScore: number;
    attendanceRate: number;
    enrolledSubjects?: string[];
  } | null;
}

export interface AuthResponse {
  user: AuthUser;
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
}

export interface UserProfile {
  id: string;
  email: string;
  role: string;
  status: string;
  parent?: {
    firstName: string;
    lastName: string;
    avatarUrl?: string | null;
  } | null;
  tutor?: {
    firstName?: string;
    lastName?: string;
    avatarUrl?: string | null;
  } | null;
  child?: {
    id: string;
    name: string;
    grade: string;
    avgScore: number;
    attendanceRate: number;
    enrolledSubjects?: string[];
  } | null;
}

export const authApi = {
  login: (body: LoginPayload) =>
    apiClient.post<AuthResponse>("/auth/login", body),
  register: (body: RegisterPayload) =>
    apiClient.post<AuthResponse>("/auth/register", body),
  refresh: (refreshToken: string) =>
    apiClient.post<AuthResponse>("/auth/refresh", { refreshToken }),
  forgotPassword: (email: string) =>
    apiClient.post<{ message: string }>("/auth/forgot-password", { email }),
  resetPassword: (
    token: string,
    email: string,
    code: string,
    password: string,
  ) =>
    apiClient.post<{ message: string }>("/auth/reset-password", {
      token,
      email,
      code,
      password,
    }),
  sendOtp: (email: string) =>
    apiClient.post<{ message: string }>("/auth/send-otp", { email }),
  verifyOtp: (email: string, code: string) =>
    apiClient.post<{ message: string }>("/auth/verify-otp", { email, code }),
  getProfile: () => apiClient.get<UserProfile>("/users/me"),
  updateProfile: (body: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    location?: string;
  }) => apiClient.put<UserProfile>("/users/me", body),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiClient.put("/users/me/password", { currentPassword, newPassword }),
};

export function extractDisplayName(user: {
  email: string;
  role: string;
  parent?: { firstName: string; lastName: string } | null;
  tutor?: { firstName?: string; lastName?: string } | null;
  child?: { name: string } | null;
}): string {
  const role = user.role.toUpperCase();
  if (role === "PARENT" && user.parent) {
    return `${user.parent.firstName} ${user.parent.lastName}`.trim();
  }
  if (role === "TUTOR" && user.tutor?.firstName) {
    return `${user.tutor.firstName} ${user.tutor.lastName ?? ""}`.trim();
  }
  if (role === "CHILD" && user.child?.name) {
    return user.child.name;
  }
  return user.email.split("@")[0];
}

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

/** Resolve a relative avatar path (e.g. /uploads/file.jpg) to a full URL */
export function resolveAvatarUrl(
  url: string | null | undefined,
): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("/")) return `${API_BASE}${url}`;
  return url;
}

export function extractAvatarUrl(user: {
  role: string;
  parent?: { avatarUrl?: string | null } | null;
  tutor?: { avatarUrl?: string | null } | null;
}): string | undefined {
  const role = user.role.toUpperCase();
  const url =
    role === "PARENT"
      ? user.parent?.avatarUrl
      : role === "TUTOR"
        ? user.tutor?.avatarUrl
        : undefined;
  return resolveAvatarUrl(url);
}
