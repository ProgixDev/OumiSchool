import { useState, useCallback } from "react";
import { Alert } from "react-native";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { getToken } from "@/hooks/api/client";
import { resourcesApi } from "@/hooks/api/resources";

interface UseResourceActionsResult {
  handleShare: () => Promise<void>;
  handleDownload: () => Promise<void>;
  isBusy: boolean;
}

/**
 * Provides share and download actions for a resource viewer.
 * Downloads the file to cache using the secure authenticated endpoint,
 * then opens the native share sheet.
 */
export function useResourceActions(
  resourceId: string,
  resourceTitle: string,
): UseResourceActionsResult {
  const [isBusy, setIsBusy] = useState(false);

  const downloadToCache = useCallback(async (): Promise<string | null> => {
    const token = await getToken();
    if (!token) {
      Alert.alert("Erreur", "Session expirée. Veuillez vous reconnecter.");
      return null;
    }

    const url = resourcesApi.getSecureDownloadUrl(resourceId);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      Alert.alert("Erreur", "Le téléchargement a échoué. Veuillez réessayer.");
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const ext = mimeToExtension(contentType);
    const safeName = resourceTitle.replace(/[^a-zA-Z0-9_\-. ]/g, "_");
    const fileName = `${safeName}.${ext}`;

    const localFile = new FileSystem.File(FileSystem.Paths.cache, fileName);
    if (localFile.exists) {
      localFile.delete();
    }

    const blob = await response.blob();
    const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
    localFile.write(new Uint8Array(arrayBuffer));

    return localFile.uri;
  }, [resourceId, resourceTitle]);

  const handleShare = useCallback(async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const uri = await downloadToCache();
      if (!uri) return;

      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(uri, {
          dialogTitle: `Partager ${resourceTitle}`,
        });
      } else {
        Alert.alert(
          "Erreur",
          "Le partage n'est pas disponible sur cet appareil.",
        );
      }
    } catch (error) {
      console.error("Share error:", error);
      Alert.alert("Erreur", "Une erreur est survenue lors du partage.");
    } finally {
      setIsBusy(false);
    }
  }, [isBusy, downloadToCache, resourceTitle]);

  const handleDownload = useCallback(async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const uri = await downloadToCache();
      if (!uri) return;

      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(uri, {
          dialogTitle: `Enregistrer ${resourceTitle}`,
        });
      } else {
        Alert.alert("Succès", "Fichier téléchargé avec succès.");
      }
    } catch (error) {
      console.error("Download error:", error);
      Alert.alert("Erreur", "Une erreur est survenue lors du téléchargement.");
    } finally {
      setIsBusy(false);
    }
  }, [isBusy, downloadToCache, resourceTitle]);

  return { handleShare, handleDownload, isBusy };
}

function mimeToExtension(mime: string): string {
  const map: Record<string, string> = {
    "application/pdf": "pdf",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "image/png": "png",
    "image/jpeg": "jpg",
    "application/zip": "zip",
    "text/html": "html",
  };
  const base = mime.split(";")[0].trim().toLowerCase();
  return map[base] ?? "bin";
}
