import React, { useMemo } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
} from "react-native";
import {
  CheckCircle2,
  X,
  Info,
  AlertTriangle,
  RefreshCw,
} from "lucide-react-native";

import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { RADIUS } from "@/constants/tokens";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

export type FeedbackType = "error" | "success" | "info" | "warning";

export interface FeedbackModalProps {
  visible: boolean;
  type: FeedbackType;
  title: string;
  message: string;
  primaryLabel?: string;
  onPrimaryPress?: () => void;
  dismissLabel?: string;
  onDismiss: () => void;
}

const ICON_MAP: Record<FeedbackType, React.ReactNode> = {
  success: <CheckCircle2 size={32} color={COLORS.success} />,
  error: <X size={32} color={COLORS.error.DEFAULT} />,
  warning: <AlertTriangle size={32} color={COLORS.warning} />,
  info: <Info size={32} color={COLORS.info} />,
};

const ICON_BG: Record<FeedbackType, string> = {
  success: COLORS.success + "20",
  error: COLORS.error.DEFAULT + "20",
  warning: COLORS.warning + "20",
  info: COLORS.info + "20",
};

export function FeedbackModal({
  visible,
  type,
  title,
  message,
  primaryLabel,
  onPrimaryPress,
  dismissLabel,
  onDismiss,
}: FeedbackModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <Pressable style={styles.overlay} onPress={onDismiss}>
        <Pressable style={styles.content} onPress={(e) => e.stopPropagation()}>
          <View
            style={[styles.iconContainer, { backgroundColor: ICON_BG[type] }]}
          >
            {ICON_MAP[type]}
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.buttons}>
            {onPrimaryPress && (
              <TouchableOpacity
                style={[styles.btn, styles.btnPrimary]}
                onPress={onPrimaryPress}
              >
                {type === "error" && (
                  <RefreshCw
                    size={16}
                    color="white"
                    style={{ marginRight: 6 }}
                  />
                )}
                <Text style={[styles.btnText, styles.btnTextPrimary]}>
                  {primaryLabel ?? "OK"}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.btn} onPress={onDismiss}>
              <Text style={styles.btnText}>
                {dismissLabel ?? (onPrimaryPress ? "Annuler" : "Fermer")}
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    content: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 24,
      width: "100%",
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15,
      shadowRadius: 24,
      elevation: 8,
    },
    iconContainer: {
      width: 72,
      height: 72,
      borderRadius: 36,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
    },
    title: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      fontWeight: "700",
      color: colors.textPrimary,
      textAlign: "center",
      marginBottom: 8,
    },
    message: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
      marginBottom: 24,
    },
    buttons: {
      width: "100%",
      gap: 10,
    },
    btn: {
      flexDirection: "row",
      paddingVertical: 12,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    btnPrimary: {
      backgroundColor: colors.accent,
    },
    btnText: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    btnTextPrimary: {
      color: "white",
    },
  });
