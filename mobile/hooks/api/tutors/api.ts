import { apiClient } from "../client";

export interface TutorUser {
  email: string;
  firstName?: string;
  lastName?: string;
}

export interface TutorListItem {
  id: string;
  userId: string;
  firstName: string | null;
  lastName: string | null;
  bio: string | null;
  hourlyRate: number;
  subjects: string[];
  location: string | null;
  avatarUrl: string | null;
  rating: number;
  reviewsCount: number;
  experience: string | null;
  user: TutorUser;
}

export interface AvailabilitySlot {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface TutorUpdatePayload {
  firstName?: string;
  lastName?: string;
  bio?: string;
  hourlyRate?: number;
  subjects?: string[];
  languages?: string[];
  location?: string;
  experience?: string;
  qualifications?: string[];
  sessionPricing?: Record<string, unknown>;
}

export interface TutorStudentRow {
  child: {
    id: string;
    name: string;
    grade: string;
    dateOfBirth?: string | null;
    avgScore?: number;
    attendanceRate?: number;
    avatar?: string | null;
  };
  parent: {
    id: string;
    firstName?: string;
    lastName?: string;
    user?: { email?: string };
  };
  sessionsTotal: number;
  nextSessionAt: string | null;
  progressScore: number;
  attendanceRate: number;
  primarySubject?: {
    id: string;
    name: string;
    color: string;
  } | null;
}

export interface RevenueEntry {
  id: string;
  sessionId?: string | null;
  resourceId?: string | null;
  tutorId: string;
  gross: number;
  commission: number;
  net: number;
  createdAt: string;
  session?: {
    id: string;
    startTime: string;
    endTime: string;
    status: string;
    child?: {
      id: string;
      name?: string;
      user?: { firstName?: string; lastName?: string };
    };
  } | null;
  resource?: {
    id: string;
    title: string;
    price: number | null;
  } | null;
}

export interface PayoutRecord {
  id: string;
  amount: number;
  provider?: "stripe" | "paypal" | "manual";
  providerRef?: string | null;
  providerFee?: number | null;
  reference?: string | null;
  methodId?: string | null;
  method?: {
    id: string;
    type: string;
    label: string;
  } | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  requestedAt?: string | null;
  approvedAt?: string | null;
  paidAt?: string | null;
  failedAt?: string | null;
  failureReason?: string | null;
  status:
    | "RECORDED"
    | "PENDING"
    | "PROCESSING"
    | "PAID"
    | "FAILED"
    | "CANCELLED";
  tutor?: {
    id: string;
    firstName?: string;
    lastName?: string;
  };
}

export interface TutorSessionRow {
  id: string;
  childId: string;
  parentId: string;
  tutorId: string;
  subjectId: string | null;
  startTime: string;
  endTime: string;
  status: string;
  mode: string;
  price: number;
  meetingLink?: string | null;
  child?: {
    id: string;
    name?: string;
    grade?: string;
    avatar?: string | null;
    user?: { firstName?: string; lastName?: string; email?: string };
  };
  parent?: {
    id: string;
    firstName?: string;
    lastName?: string;
    user?: { email?: string };
  };
  subject?: {
    id: string;
    name: string;
    color: string;
    icon?: string | null;
  } | null;
}

export type TutorPayoutMethodType = "stripe_connect" | "paypal";

export interface TutorPayoutMethod {
  id: string;
  tutorId: string;
  type: TutorPayoutMethodType;
  label: string;
  accountDetails: Record<string, unknown> | null;
  isDefault: boolean;
  createdAt: string;
}

export type CreateTutorPayoutMethodPayload =
  | {
      type: "stripe_connect";
      label: string;
      isDefault?: boolean;
    }
  | {
      type: "paypal";
      label: string;
      accountDetails: { email: string };
      isDefault?: boolean;
    };

export interface BookedSlot {
  startTime: string;
  endTime: string;
}

export interface CreateAvailabilityPayload {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export const tutorApi = {
  list: (params?: {
    subject?: string;
    minRating?: number;
    maxPrice?: number;
  }) => {
    const qs = params
      ? `?${new URLSearchParams(params as Record<string, string>)}`
      : "";
    return apiClient.get<TutorListItem[]>(`/tutors${qs}`);
  },
  detail: (id: string) => apiClient.get<TutorListItem>(`/tutors/${id}`),
  availability: (id: string) =>
    apiClient.get<AvailabilitySlot[]>(`/tutors/${id}/availability`),
  lessons: (id: string) => apiClient.get<unknown[]>(`/tutors/${id}/lessons`),
  reviews: (tutorId: string) =>
    apiClient.get<unknown[]>(`/tutors/${tutorId}/reviews`),
  bookedSlots: (id: string, from: string, to: string) =>
    apiClient.get<BookedSlot[]>(
      `/tutors/${id}/booked-slots?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),
  // Tutor-self endpoints
  updateMe: (body: TutorUpdatePayload) =>
    apiClient.put<TutorListItem>("/tutors/me", body),
  getMe: () => apiClient.get<TutorListItem>("/tutors/me"),
  uploadAvatar: (uri: string, fileName: string) => {
    const hasImageExt = /\.(jpe?g|png|webp|gif)$/i.test(fileName);
    const safeName = hasImageExt ? fileName : `${fileName}.jpg`;
    const form = new FormData();
    form.append("avatar", {
      uri,
      name: safeName,
      type: "image/jpeg",
    } as unknown as Blob);
    return apiClient.postForm<TutorListItem>("/tutors/me/avatar", form);
  },
  getMyResources: () => apiClient.get<TutorListItem[]>("/tutors/me/resources"),
  getMyStudents: () => apiClient.get<TutorStudentRow[]>("/tutors/me/students"),
  getMySessions: () => apiClient.get<TutorSessionRow[]>("/tutors/me/sessions"),
  getMyEarnings: () =>
    apiClient.get<{ total: number; thisMonth: number }>("/tutors/me/earnings"),
  getMyAvailability: () =>
    apiClient.get<AvailabilitySlot[]>("/tutors/me/availability"),
  addAvailability: (body: CreateAvailabilityPayload) =>
    apiClient.post<AvailabilitySlot>("/tutors/me/availability", body),
  updateAvailability: (id: string, body: CreateAvailabilityPayload) =>
    apiClient.put<AvailabilitySlot>(`/tutors/me/availability/${id}`, body),
  deleteAvailability: (id: string) =>
    apiClient.del<void>(`/tutors/me/availability/${id}`),
  toggleAvailability: (id: string) =>
    apiClient.patch<AvailabilitySlot>(`/tutors/me/availability/${id}/toggle`),
  getMyRevenue: () =>
    apiClient
      .get<{ entries: RevenueEntry[]; totals: unknown }>("/revenue/tutor/me")
      .then((res) => (res as any)?.entries ?? res),
  getMyPayouts: () =>
    apiClient.get<PayoutRecord[]>("/revenue/tutor/me/payouts"),
  getMyPayoutMethods: () =>
    apiClient.get<TutorPayoutMethod[]>("/tutors/me/payout-methods"),
  createPayoutMethod: (body: CreateTutorPayoutMethodPayload) =>
    apiClient.post<TutorPayoutMethod>("/tutors/me/payout-methods", body),
  deletePayoutMethod: (id: string) =>
    apiClient.del<void>(`/tutors/me/payout-methods/${id}`),
  getTutorPayoutMethods: (tutorId: string) =>
    apiClient.get<
      Pick<TutorPayoutMethod, "id" | "type" | "label" | "isDefault" | "createdAt">[]
    >(`/tutors/${tutorId}/payout-methods`),
};
