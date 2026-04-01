import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Pdf from "react-native-pdf";
import * as Sharing from "expo-sharing";
import { ArrowLeft, Share2 } from "lucide-react-native";

let _sharingAvailable: boolean | null = null;
import { FONTS } from "@/config/fonts";

interface GeneratedPdfViewerProps {
  visible: boolean;
  uri: string;
  title: string;
  onClose: () => void;
}

export function GeneratedPdfViewer({
  visible,
  uri,
  title,
  onClose,
}: GeneratedPdfViewerProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pdfError, setPdfError] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const handleShare = async () => {
    if (isSharing) return;
    setIsSharing(true);
    try {
      if (_sharingAvailable === null) {
        _sharingAvailable = await Sharing.isAvailableAsync();
      }
      if (!_sharingAvailable) {
        Alert.alert(
          "Partage indisponible",
          "Le partage n'est pas disponible sur cet appareil.",
        );
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: title,
      });
    } catch {
      Alert.alert("Erreur", "Impossible de partager le PDF.");
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn}>
            <ArrowLeft size={24} color="#1E293B" />
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.headerRight}>
            {totalPages > 0 && (
              <Text style={styles.pageIndicator}>
                {currentPage}/{totalPages}
              </Text>
            )}
            <TouchableOpacity
              onPress={handleShare}
              disabled={isSharing}
              style={[styles.shareBtn, isSharing && { opacity: 0.5 }]}
            >
              {isSharing ? (
                <ActivityIndicator size="small" color="#8B5CF6" />
              ) : (
                <Share2 size={20} color="#8B5CF6" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.content}>
          {pdfError ? (
            <View style={styles.centered}>
              <Text style={styles.errorText}>
                Impossible de charger le PDF.
              </Text>
            </View>
          ) : (
            <Pdf
              source={{ uri, cache: false }}
              style={styles.pdf}
              onLoadComplete={(numberOfPages) => setTotalPages(numberOfPages)}
              onPageChanged={(page) => setCurrentPage(page)}
              onError={() => setPdfError(true)}
              enablePaging
              trustAllCerts={false}
            />
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const { width, height } = Dimensions.get("window");

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  backBtn: { padding: 4 },
  title: {
    flex: 1,
    fontFamily: FONTS.secondary,
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
    marginHorizontal: 12,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pageIndicator: {
    fontFamily: FONTS.secondary,
    fontSize: 12,
    color: "#64748B",
  },
  shareBtn: { padding: 4 },
  content: { flex: 1 },
  pdf: { width, height: height - 100 },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    fontFamily: FONTS.secondary,
    fontSize: 14,
    color: "#EF4444",
    textAlign: "center",
  },
});
