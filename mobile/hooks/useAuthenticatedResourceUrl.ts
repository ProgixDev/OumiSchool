import { useState, useEffect, useCallback } from "react";
import { getToken } from "@/hooks/api/client";
import { resourcesApi } from "@/hooks/api/resources";

interface UseAuthenticatedResourceUrlOptions {
  visible: boolean;
  resourceId: string;
}

interface UseAuthenticatedResourceUrlResult {
  url: string | null;
  headers: Record<string, string>;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

/**
 * Resolves the authenticated download-secure URL and provides
 * the JWT auth header for native components (PDF viewer, video player).
 * Runs a preflight check to surface 403s gracefully.
 */
export function useAuthenticatedResourceUrl({
  visible,
  resourceId,
}: UseAuthenticatedResourceUrlOptions): UseAuthenticatedResourceUrlResult {
  const [url, setUrl] = useState<string | null>(null);
  const [headers, setHeaders] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolve = useCallback(async () => {
    if (!resourceId) return;
    setIsLoading(true);
    setError(null);
    setUrl(null);
    try {
      const token = await getToken();
      if (!token) {
        setError("Session expirée. Veuillez vous reconnecter.");
        return;
      }

      const authHeaders = { Authorization: `Bearer ${token}` };
      const resourceUrl = resourcesApi.getSecureDownloadUrl(resourceId);

      // Preflight: check access. Abort immediately after getting status
      // so we don't download the entire file body.
      const controller = new AbortController();
      const res = await fetch(resourceUrl, {
        method: "GET",
        headers: authHeaders,
        signal: controller.signal,
      });
      const status = res.status;
      controller.abort(); // stop body download

      if (status === 403) {
        setError(
          "Accès refusé. Ajoutez la ressource à votre bibliothèque ou achetez-la pour continuer.",
        );
        return;
      }
      if (status < 200 || status >= 300) {
        setError("Impossible de charger la ressource. Veuillez réessayer.");
        return;
      }

      // Access confirmed — hand URL + headers to the native component
      setHeaders(authHeaders);
      setUrl(resourceUrl);
    } catch (err: unknown) {
      // Ignore AbortError from our own controller.abort()
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setError("Impossible de charger la ressource. Veuillez réessayer.");
    } finally {
      setIsLoading(false);
    }
  }, [resourceId]);

  useEffect(() => {
    if (visible) {
      resolve();
    } else {
      setUrl(null);
      setHeaders({});
      setError(null);
      setIsLoading(false);
    }
  }, [visible, resolve]);

  return { url, headers, isLoading, error, retry: resolve };
}
