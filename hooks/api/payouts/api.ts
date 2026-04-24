import { apiClient } from "@/hooks/api/client";

export interface PayoutBalance {
  available: number; // cents
  pending: number; // cents
  minThreshold: number; // cents
  holdDays: number;
  paypalEnabled: boolean;
}

export interface StripeConnectStatus {
  status: "pending" | "active" | "rejected" | "restricted" | null;
  onboardedAt: string | null;
}

export type PayoutStatus =
  | "RECORDED"
  | "PENDING"
  | "PROCESSING"
  | "PAID"
  | "FAILED"
  | "CANCELLED";

export const payoutsApi = {
  getBalance: () => apiClient.get<PayoutBalance>("/tutors/me/payouts/balance"),
  getStripeStatus: () =>
    apiClient.get<StripeConnectStatus>("/tutors/me/stripe-connect/status"),
  createStripeOnboarding: () =>
    apiClient.post<{ url: string }>("/tutors/me/stripe-connect/onboarding"),
  request: (methodId: string) =>
    apiClient.post<{ id: string; status: PayoutStatus; amount: number }>(
      "/tutors/me/payouts/request",
      { methodId },
    ),
  cancel: (id: string) =>
    apiClient.post<{ id: string; status: PayoutStatus }>(
      `/tutors/me/payouts/${id}/cancel`,
    ),
};
