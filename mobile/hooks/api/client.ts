import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";
const TOKEN_KEY = "auth_token";
const REFRESH_TOKEN_KEY = "refresh_token";

// ── Mutex for token refresh ──────────────────────────────────────────────────
// When multiple requests hit 401 simultaneously, only one refresh call is made.
// The others wait on the same promise.
let refreshingPromise: Promise<string> | null = null;

// ── Token helpers ────────────────────────────────────────────────────────────

export async function getToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function getRefreshToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setToken(token: string): Promise<void> {
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function setRefreshToken(token: string): Promise<void> {
  await AsyncStorage.setItem(REFRESH_TOKEN_KEY, token);
}

export async function clearTokens(): Promise<void> {
  await AsyncStorage.multiRemove([TOKEN_KEY, REFRESH_TOKEN_KEY]);
}

// ── Refresh access token ─────────────────────────────────────────────────────
// Uses a raw fetch (not `request()`) to avoid recursion.

async function refreshAccessToken(): Promise<string> {
  const currentRefreshToken = await getRefreshToken();
  if (!currentRefreshToken) {
    throw new Error("No refresh token available");
  }

  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: currentRefreshToken }),
  });

  const json = await res.json();

  if (!res.ok || !json.success) {
    throw new Error(json?.error?.message ?? `Refresh failed: ${res.status}`);
  }

  const { accessToken, refreshToken: newRefreshToken } = json.data.tokens as {
    accessToken: string;
    refreshToken: string;
  };

  await setToken(accessToken);
  await setRefreshToken(newRefreshToken);

  return accessToken;
}

// ── Core request function ────────────────────────────────────────────────────

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  isFormData = false,
): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (!isFormData && body !== undefined)
    headers["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: isFormData
      ? (body as FormData)
      : body !== undefined
        ? JSON.stringify(body)
        : undefined,
  });

  // ── Handle 401 with token refresh ───────────────────────────────────────
  if (res.status === 401 && path !== "/auth/refresh") {
    const currentRefreshToken = await getRefreshToken();

    if (currentRefreshToken) {
      // Attempt to refresh the access token.
      // Use the mutex so concurrent 401s only trigger one refresh call.
      let newAccessToken: string;
      try {
        if (!refreshingPromise) {
          refreshingPromise = refreshAccessToken().finally(() => {
            refreshingPromise = null;
          });
        }
        newAccessToken = await refreshingPromise;
      } catch {
        // Refresh itself failed — both tokens are invalid.
        throw new Error("Session expired");
      }

      // Retry the original request with the fresh access token.
      const retryHeaders: Record<string, string> = {
        Authorization: `Bearer ${newAccessToken}`,
      };
      if (!isFormData && body !== undefined)
        retryHeaders["Content-Type"] = "application/json";

      const retryRes = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: retryHeaders,
        body: isFormData
          ? (body as FormData)
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
      });

      if (retryRes.status === 204) return undefined as T;

      const retryJson = await retryRes.json();
      if (!retryRes.ok || !retryJson.success) {
        throw new Error(
          retryJson?.error?.message ?? `Request failed: ${retryRes.status}`,
        );
      }
      return retryJson.data as T;
    }
  }

  // ── Normal response handling ────────────────────────────────────────────
  if (res.status === 204) return undefined as T;

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json?.error?.message ?? `Request failed: ${res.status}`);
  }
  return json.data as T;
}

// ── Public API client ────────────────────────────────────────────────────────

export const apiClient = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  del: <T>(path: string) => request<T>("DELETE", path),
  postForm: <T>(path: string, form: FormData) =>
    request<T>("POST", path, form, true),
};
