import { Redirect } from "expo-router";
import { useEffect, useState } from "react";

import {
  authApi,
  extractDisplayName,
  extractAvatarUrl,
} from "@/hooks/api/auth";
import { clearTokens, getToken } from "@/hooks/api/client";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  saveAuthState,
  clearPersistedAuth,
  type UserRole,
} from "@/store/slices/authSlice";
import type { AppDispatch } from "@/store/store";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1_000;

type Target = "/sign-in" | "/(tabs)" | "/(tabs-tutor)" | "/(tabs-child)";

function routeForRole(role: string): Target {
  if (role === "tutor") return "/(tabs-tutor)";
  if (role === "child") return "/(tabs-child)";
  return "/(tabs)";
}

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

function parseRole(raw: string): UserRole | null {
  const upper = raw.toUpperCase();
  if (upper === "TUTOR") return "tutor";
  if (upper === "CHILD") return "child";
  if (upper === "PARENT") return "parent";
  return null;
}

/** Fire-and-forget: refresh profile from API to keep persisted data fresh. */
function backgroundRefresh(dispatch: AppDispatch) {
  authApi
    .getProfile()
    .then(async (profile) => {
      const appRole = parseRole(profile.role);
      if (!appRole) return;

      const freshToken = await getToken();
      if (!freshToken) return;

      dispatch(
        saveAuthState({
          user: {
            id: profile.id,
            email: profile.email,
            name: extractDisplayName(profile),
            role: appRole,
            avatar: extractAvatarUrl(profile),
          },
          token: freshToken,
        }) as any,
      );
    })
    .catch(async (err) => {
      if (isAuthError(err)) {
        await clearTokens();
        dispatch(clearPersistedAuth() as any);
      }
      // Network errors: silently ignore — cached data stands
    });
}

export default function Index() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const token = useAppSelector((state) => state.auth.token);
  const [target, setTarget] = useState<Target | null>(null);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      // Case 1: Auth state already hydrated from persisted storage (by _layout.tsx)
      if (user && token) {
        if (mounted) setTarget(routeForRole(user.role));
        backgroundRefresh(dispatch);
        return;
      }

      // Case 2: No stored token at all — go to sign-in
      const storedToken = await getToken();
      if (!storedToken) {
        if (mounted) setTarget("/sign-in");
        return;
      }

      // Case 3: Token exists but no persisted user — fetch from API (with retries)
      let lastErr: unknown;
      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
          const profile = await authApi.getProfile();
          const appRole = parseRole(profile.role);
          if (!appRole) {
            await clearTokens();
            dispatch(clearPersistedAuth() as any);
            if (mounted) setTarget("/sign-in");
            return;
          }

          const currentToken = (await getToken()) ?? storedToken;

          dispatch(
            saveAuthState({
              user: {
                id: profile.id,
                email: profile.email,
                name: extractDisplayName(profile),
                role: appRole,
                avatar: extractAvatarUrl(profile),
              },
              token: currentToken,
            }) as any,
          );

          if (mounted) setTarget(routeForRole(appRole));
          return;
        } catch (err) {
          lastErr = err;

          if (isAuthError(err)) {
            console.warn("[bootstrap] Session expired:", err);
            await clearTokens();
            dispatch(clearPersistedAuth() as any);
            if (mounted) setTarget("/sign-in");
            return;
          }

          if (isNetworkError(err) && attempt < MAX_RETRIES - 1) {
            console.warn(
              `[bootstrap] Network error, retrying (${attempt + 1}/${MAX_RETRIES})...`,
            );
            await wait(RETRY_DELAY_MS * (attempt + 1));
            continue;
          }

          break;
        }
      }

      // All retries exhausted — don't clear tokens so next restart can try again
      console.warn("[bootstrap] Could not restore session:", lastErr);
      if (mounted) setTarget("/sign-in");
    }

    bootstrap();

    return () => {
      mounted = false;
    };
  }, [dispatch, user, token]);

  if (!target) return null;

  return <Redirect href={target} />;
}
