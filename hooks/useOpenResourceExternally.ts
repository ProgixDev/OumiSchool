import { useCallback } from "react";
import { Linking } from "react-native";

import { useGenerateViewToken } from "@/hooks/api/resources";
import { buildViewUrl } from "@/components/resource-viewers/types";

type OpenResult = { success: true } | { success: false; error: string };

export function useOpenResourceExternally() {
  const generateToken = useGenerateViewToken();

  const open = useCallback(
    async (resourceId: string): Promise<OpenResult> => {
      try {
        const { token } = await generateToken.mutateAsync(resourceId);
        const url = buildViewUrl(resourceId, token);
        await Linking.openURL(url);
        return { success: true };
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Impossible d'ouvrir la ressource.";
        return { success: false, error: message };
      }
    },
    [generateToken],
  );

  return { open, isOpening: generateToken.isPending };
}
