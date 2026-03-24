import { Redirect } from "expo-router";
import { useEffect, useState } from "react";

import {
  authApi,
  extractDisplayName,
  extractAvatarUrl,
} from "@/hooks/api/auth";
import { clearTokens, getToken } from "@/hooks/api/client";
import { useAppDispatch } from "@/store/hooks";
import { loginSuccess, logout } from "@/store/slices/authSlice";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1_000;

function isNetworkError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return msg.includes("network") || msg.includes("fetch");
}

function isAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return msg.includes("session expired") || msg.includes("unauthorized");
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function Index() {
  const dispatch = useAppDispatch();
  const [target, setTarget] = useState<
    "/sign-in" | "/(tabs)" | "/(tabs-tutor)" | "/(tabs-child)" | null
  >(null);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      const token = await getToken();
      if (!token) {
        if (mounted) setTarget("/sign-in");
        return;
      }

      // Retry getProfile to handle transient network issues on cold start
      let lastErr: unknown;
      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
          const profile = await authApi.getProfile();
          const rawRole = profile.role.toUpperCase();
          let appRole: "parent" | "tutor" | "child";
          if (rawRole === "TUTOR") {
            appRole = "tutor";
          } else if (rawRole === "CHILD") {
            appRole = "child";
          } else if (rawRole === "PARENT") {
            appRole = "parent";
          } else {
            await clearTokens();
            dispatch(logout());
            if (mounted) setTarget("/sign-in");
            return;
          }

          // Re-read token — it may have been refreshed by the API client
          const currentToken = (await getToken()) ?? token;

          dispatch(
            loginSuccess({
              user: {
                id: profile.id,
                email: profile.email,
                name: extractDisplayName(profile),
                role: appRole,
                avatar: extractAvatarUrl(profile),
              },
              token: currentToken,
            }),
          );

          if (mounted) {
            setTarget(
              appRole === "tutor"
                ? "/(tabs-tutor)"
                : appRole === "child"
                  ? "/(tabs-child)"
                  : "/(tabs)",
            );
          }
          return; // success — exit early
        } catch (err) {
          lastErr = err;

          // Auth errors: token/session truly invalid — no point retrying
          if (isAuthError(err)) {
            console.warn("[bootstrap] Session expired:", err);
            await clearTokens();
            dispatch(logout());
            if (mounted) setTarget("/sign-in");
            return;
          }

          // Network errors: retry after a delay (cold start, slow connection)
          if (isNetworkError(err) && attempt < MAX_RETRIES - 1) {
            console.warn(
              `[bootstrap] Network error, retrying (${attempt + 1}/${MAX_RETRIES})...`,
            );
            await wait(RETRY_DELAY_MS * (attempt + 1));
            continue;
          }

          // Non-network, non-auth error — don't retry
          break;
        }
      }

      // All retries exhausted or non-retryable error
      // Redirect to sign-in but do NOT clear tokens so next restart can try again
      console.warn("[bootstrap] Could not restore session:", lastErr);
      if (mounted) setTarget("/sign-in");
    }

    bootstrap();

    return () => {
      mounted = false;
    };
  }, [dispatch]);

  if (!target) return null;

  return <Redirect href={target} />;
}
