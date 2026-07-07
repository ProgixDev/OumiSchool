import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { useAppSelector } from "@/store/hooks";
import { isOnboardingCompleted } from "@/utils/onboarding";

type OnboardingState = "loading" | "completed" | "pending";

export default function Index() {
  const auth = useAppSelector((state) => state.auth);
  const [onboardingState, setOnboardingState] =
    useState<OnboardingState>("loading");

  useEffect(() => {
    let cancelled = false;
    isOnboardingCompleted().then((done) => {
      if (cancelled) return;
      setOnboardingState(done ? "completed" : "pending");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!auth.hydrated || onboardingState === "loading") {
    return null;
  }

  if (auth.isAuthenticated && auth.user) {
    if (auth.user.role === "tutor") return <Redirect href="/(tabs-tutor)" />;
    if (auth.user.role === "child") return <Redirect href="/(tabs-child)" />;
    return <Redirect href="/(tabs)" />;
  }

  if (onboardingState === "completed") {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return <Redirect href="/onboarding" />;
}
