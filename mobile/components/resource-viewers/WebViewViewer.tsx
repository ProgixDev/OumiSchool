import React, { useState, useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { ArrowLeft, RefreshCw } from "lucide-react-native";

import { THEME } from "@/config/theme";
import { useResourceViewerToken } from "@/hooks/useResourceViewerToken";
import { buildViewUrl, type ResourceViewerProps } from "./types";
import { ViewerHeaderActions } from "./ViewerHeaderActions";
import { useResourceActions } from "./useResourceActions";

export function WebViewViewer({
  visible,
  resourceId,
  resourceTitle,
  onClose,
}: ResourceViewerProps) {
  const [webViewLoading, setWebViewLoading] = useState(true);
  const [webViewTimedOut, setWebViewTimedOut] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { handleShare, handleDownload, isBusy } = useResourceActions(
    resourceId,
    resourceTitle,
  );

  const { url, isLoading, error, retry } = useResourceViewerToken({
    visible,
    resourceId,
    buildUrl: buildViewUrl,
  });

  const clearLoadTimer = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const handleLoadEnd = useCallback(() => {
    clearLoadTimer();
    setWebViewLoading(false);
  }, [clearLoadTimer]);

  const handleLoadStart = useCallback(() => {
    clearLoadTimer();
    setWebViewLoading(true);
    setWebViewTimedOut(false);
    timeoutRef.current = setTimeout(() => {
      setWebViewLoading(false);
      setWebViewTimedOut(true);
    }, 20000);
  }, [clearLoadTimer]);

  const handleWebViewError = useCallback(() => {
    clearLoadTimer();
    setWebViewLoading(false);
  }, [clearLoadTimer]);

  const handleRetry = useCallback(() => {
    clearLoadTimer();
    setWebViewTimedOut(false);
    retry();
  }, [clearLoadTimer, retry]);

  useEffect(() => {
    if (!visible) {
      clearLoadTimer();
      setWebViewTimedOut(false);
      setWebViewLoading(true);
    }
    return clearLoadTimer;
  }, [visible, clearLoadTimer]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn}>
            <ArrowLeft size={24} color={THEME.colors.text} />
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>
            {resourceTitle}
          </Text>
          <ViewerHeaderActions
            onShare={handleShare}
            onDownload={handleDownload}
            isBusy={isBusy}
            color={THEME.colors.text}
          />
        </View>

        <View style={styles.content}>
          {isLoading && (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={THEME.colors.primary} />
              <Text style={styles.loadingText}>Chargement...</Text>
            </View>
          )}

          {error && (
            <View style={styles.centered}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={handleRetry}>
                <RefreshCw size={18} color={THEME.colors.white} />
                <Text style={styles.retryText}>Réessayer</Text>
              </TouchableOpacity>
            </View>
          )}

          {url && webViewTimedOut && (
            <View style={styles.centered}>
              <Text style={styles.errorText}>
                La ressource met trop de temps à charger. Vérifiez votre
                connexion.
              </Text>
              <TouchableOpacity style={styles.retryBtn} onPress={handleRetry}>
                <RefreshCw size={18} color={THEME.colors.white} />
                <Text style={styles.retryText}>Réessayer</Text>
              </TouchableOpacity>
            </View>
          )}

          {url && !webViewTimedOut && (
            <>
              <WebView
                source={{ uri: url }}
                style={styles.webview}
                onLoadStart={handleLoadStart}
                onLoadEnd={handleLoadEnd}
                onError={handleWebViewError}
                javaScriptEnabled
                domStorageEnabled
                startInLoadingState={false}
                originWhitelist={["*"]}
                mixedContentMode="always"
                allowsInlineMediaPlayback
              />
              {webViewLoading && (
                <View style={styles.loadingOverlay}>
                  <ActivityIndicator
                    size="large"
                    color={THEME.colors.primary}
                  />
                </View>
              )}
            </>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.white },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  backBtn: { padding: 4 },
  title: {
    flex: 1,
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
    color: THEME.colors.text,
    marginHorizontal: THEME.spacing.md,
  },
  content: { flex: 1 },
  webview: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: THEME.spacing.xxl,
  },
  loadingText: {
    marginTop: THEME.spacing.md,
    fontSize: 14,
    color: THEME.colors.subtext,
  },
  errorText: {
    fontSize: 15,
    color: THEME.colors.error,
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
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.8)",
  },
});
