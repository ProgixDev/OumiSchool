import React from "react";
import {
  View,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { Share2, Download } from "lucide-react-native";

interface ViewerHeaderActionsProps {
  onShare: () => void;
  onDownload: () => void;
  isBusy: boolean;
  /** Icon color — defaults to dark text for light headers, pass white for dark headers */
  color?: string;
}

export function ViewerHeaderActions({
  onShare,
  onDownload,
  isBusy,
  color = "#1e293b",
}: ViewerHeaderActionsProps) {
  return (
    <View style={styles.container}>
      {isBusy ? (
        <ActivityIndicator size="small" color={color} style={styles.spinner} />
      ) : (
        <>
          <TouchableOpacity onPress={onShare} style={styles.btn} hitSlop={8}>
            <Share2 size={20} color={color} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDownload} style={styles.btn} hitSlop={8}>
            <Download size={20} color={color} />
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  btn: {
    padding: 4,
  },
  spinner: {
    width: 52,
  },
});
