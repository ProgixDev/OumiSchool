import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Pdf from "react-native-pdf";
import { ArrowLeft, RefreshCw } from "lucide-react-native";

import { THEME } from "@/config/theme";
import { useAuthenticatedResourceUrl } from "@/hooks/useAuthenticatedResourceUrl";
import type { ResourceViewerProps } from "./types";
import { ViewerHeaderActions } from "./ViewerHeaderActions";
import { useResourceActions } from "./useResourceActions";

export function PdfViewer({
  visible,
  resourceId,
  resourceTitle,
  onClose,
}: ResourceViewerProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pdfError, setPdfError] = useState(false);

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

  const handleRetry = () => {
    setPdfError(false);
    retry();
  };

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
          <View style={styles.headerRight}>
            {totalPages > 0 && (
              <Text style={styles.pageIndicator}>
                {currentPage}/{totalPages}
              </Text>
            )}
            <ViewerHeaderActions
              onShare={handleShare}
              onDownload={handleDownload}
              isBusy={isBusy}
              color={THEME.colors.text}
            />
          </View>
        </View>

        <View style={styles.content}>
          {isLoading && (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={THEME.colors.primary} />
              <Text style={styles.loadingText}>Chargement du PDF...</Text>
            </View>
          )}

          {(error || pdfError) && !isLoading && (
            <View style={styles.centered}>
              <Text style={styles.errorText}>
                {error ?? "Impossible de charger le PDF. Veuillez réessayer."}
              </Text>
              <TouchableOpacity style={styles.retryBtn} onPress={handleRetry}>
                <RefreshCw size={18} color={THEME.colors.white} />
                <Text style={styles.retryText}>Réessayer</Text>
              </TouchableOpacity>
            </View>
          )}

          {url && !pdfError && (
            <Pdf
              source={{ uri: url, headers, cache: true }}
              style={styles.pdf}
              onLoadComplete={(numberOfPages) => {
                setTotalPages(numberOfPages);
              }}
              onPageChanged={(page) => {
                setCurrentPage(page);
              }}
              onError={() => {
                setPdfError(true);
              }}
              enablePaging
              trustAllCerts={false}
            />
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.secondaryLight },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
    backgroundColor: THEME.colors.white,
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
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pageIndicator: {
    fontSize: 13,
    fontWeight: "600",
    color: THEME.colors.subtext,
  },
  content: { flex: 1 },
  pdf: {
    flex: 1,
    width: Dimensions.get("window").width,
  },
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
});
