import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { payoutsApi } from "./api";
import { payoutsKeys } from "./keys";
import { tutorKeys } from "@/hooks/api/tutors/keys";

export function useMyBalance() {
  return useQuery({
    queryKey: payoutsKeys.balance(),
    queryFn: () => payoutsApi.getBalance(),
  });
}

export function useStripeConnectStatus() {
  return useQuery({
    queryKey: payoutsKeys.stripeStatus(),
    queryFn: () => payoutsApi.getStripeStatus(),
  });
}

export function useStartStripeOnboarding() {
  return useMutation({
    mutationFn: () => payoutsApi.createStripeOnboarding(),
  });
}

export function useRequestPayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (methodId: string) => payoutsApi.request(methodId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: payoutsKeys.all });
      qc.invalidateQueries({ queryKey: tutorKeys.all });
    },
  });
}

export function useCancelMyPayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => payoutsApi.cancel(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: payoutsKeys.all });
      qc.invalidateQueries({ queryKey: tutorKeys.all });
    },
  });
}
