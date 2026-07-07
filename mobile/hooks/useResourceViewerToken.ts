import { useState, useEffect, useCallback, useRef } from "react";
import { resourcesApi } from "@/hooks/api/resources";

const TOKEN_TIMEOUT_MS = 15000;

interface UseResourceViewerTokenOptions {
  visible: boolean;
  resourceId: string;
  buildUrl: (resourceId: string, token: string) => string;
}

interface UseResourceViewerTokenResult {
  url: string | null;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

export function useResourceViewerToken({
  visible,
  resourceId,
  buildUrl,
}: UseResourceViewerTokenOptions): UseResourceViewerTokenResult {
  const [url, setUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const generateToken = useCallback(async () => {
    if (!resourceId) return;
    const myRequestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    setUrl(null);
    try {
      const result = await Promise.race([
        resourcesApi.generateViewToken(resourceId),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("timeout")), TOKEN_TIMEOUT_MS),
        ),
      ]);
      if (requestIdRef.current !== myRequestId) return;
      setUrl(buildUrl(resourceId, result.token));
    } catch (err) {
      if (requestIdRef.current !== myRequestId) return;
      const isTimeout = err instanceof Error && err.message === "timeout";
      setError(
        isTimeout
          ? "La ressource met trop de temps à charger. Vérifiez votre connexion."
          : "Impossible de charger la ressource. Veuillez réessayer.",
      );
    } finally {
      if (requestIdRef.current === myRequestId) {
        setIsLoading(false);
      }
    }
  }, [resourceId, buildUrl]);

  useEffect(() => {
    if (visible) {
      generateToken();
    } else {
      requestIdRef.current++;
      setUrl(null);
      setError(null);
      setIsLoading(false);
    }
  }, [visible, generateToken]);

  return { url, isLoading, error, retry: generateToken };
}
