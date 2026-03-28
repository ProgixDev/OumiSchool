import React, { useEffect, useMemo } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { VideoView, useVideoPlayer } from "expo-video";
import { ArrowLeft, RefreshCw } from "lucide-react-native";

import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { THEME } from "@/config/theme";
import { useAuthenticatedResourceUrl } from "@/hooks/useAuthenticatedResourceUrl";
import type { ResourceViewerProps } from "./types";
import { ViewerHeaderActions } from "./ViewerHeaderActions";
import { useResourceActions } from "./useResourceActions";

export function VideoViewer({
  visible,
  resourceId,
  resourceTitle,
  onClose,
}: ResourceViewerProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { handleShare, handleDownload, isBusy } = useResourceActions(
    resourceId,
    resourceTitle,
  );

  const { url, headers, isLoading, error, retry } = useAuthenticatedResourceUrl(
    {
      visible,
      resourceId,
    },
  );

  const player = useVideoPlayer(null);

  useEffect(() => {
    if (url && headers.Authorization) {
      player.replace({
        uri: url,
        headers,
      });
      player.play();
    }
  }, [url, headers, player]);

  useEffect(() => {
    if (!visible) {
      player.pause();
    }
  }, [visible, player]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn}>
            <ArrowLeft size={24} color={THEME.colors.white} />
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>
            {resourceTitle}
          </Text>
          <ViewerHeaderActions
            onShare={handleShare}
            onDownload={handleDownload}
            isBusy={isBusy}
            color={THEME.colors.white}
          />
        </View>

        <View style={styles.content}>
          {isLoading && (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={THEME.colors.white} />
              <Text style={styles.loadingText}>Chargement de la vidéo...</Text>
            </View>
          )}

          {error && (
            <View style={styles.centered}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={retry}>
                <RefreshCw size={18} color={THEME.colors.white} />
                <Text style={styles.retryText}>Réessayer</Text>
              </TouchableOpacity>
            </View>
          )}

          {url && (
            <VideoView
              player={player}
              style={styles.video}
              contentFit="contain"
              nativeControls
            />
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: "#000" },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: THEME.spacing.lg,
      paddingVertical: THEME.spacing.md,
    },
    backBtn: { padding: 4 },
    title: {
      flex: 1,
      textAlign: "center",
      fontWeight: "700",
      fontSize: 16,
      color: THEME.colors.white,
      marginHorizontal: THEME.spacing.md,
    },
    content: { flex: 1 },
    video: { flex: 1 },
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: THEME.spacing.xxl,
    },
    loadingText: {
      marginTop: THEME.spacing.md,
      fontSize: 14,
      color: "rgba(255, 255, 255, 0.7)",
    },
    errorText: {
      fontSize: 15,
      color: "#FCA5A5",
      textAlign: "center",
      marginBottom: THEME.spacing.lg,
    },
    retryBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: THEME.colors.primary,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: THEME.radius.lg,
    },
    retryText: {
      color: THEME.colors.white,
      fontWeight: "600",
      fontSize: 15,
    },
  });
