import { useState, useEffect, useCallback } from "react";
import { resourcesApi } from "@/hooks/api/resources";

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

  const generateToken = useCallback(async () => {
    if (!resourceId) return;
    setIsLoading(true);
    setError(null);
    setUrl(null);
    try {
      const { token } = await resourcesApi.generateViewToken(resourceId);
      setUrl(buildUrl(resourceId, token));
    } catch {
      setError("Impossible de charger la ressource. Veuillez réessayer.");
    } finally {
      setIsLoading(false);
    }
  }, [resourceId, buildUrl]);

  useEffect(() => {
    if (visible) {
      generateToken();
    } else {
      setUrl(null);
      setError(null);
      setIsLoading(false);
    }
  }, [visible, generateToken]);

  return { url, isLoading, error, retry: generateToken };
}
