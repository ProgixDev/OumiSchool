import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Modal,
  Pressable,
  TouchableOpacity,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { SlideInUp } from "react-native-reanimated";
import { X } from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Content rendered inside a ScrollView */
  children: React.ReactNode;
  /** Footer buttons — rendered below the scroll area with a top border */
  footer?: React.ReactNode;
  /** Max height as percentage string, e.g. "92%" */
  maxHeight?: string;
  /** Whether to show header close (X) button */
  showCloseButton?: boolean;
}

export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxHeight = "92%",
  showCloseButton = true,
}: BottomSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [androidKeyboardOffset, setAndroidKeyboardOffset] = useState(0);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const showSub = Keyboard.addListener("keyboardDidShow", (event) => {
      const keyboardHeight = event.endCoordinates?.height ?? 0;
      setAndroidKeyboardOffset(Math.max(0, keyboardHeight - insets.bottom));
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setAndroidKeyboardOffset(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [insets.bottom]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        enabled={Platform.OS === "ios"}
      >
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

          <Animated.View
            entering={SlideInUp.duration(250)}
            style={[
              styles.sheet,
              {
                maxHeight: maxHeight as any,
                marginBottom:
                  Platform.OS === "android" ? androidKeyboardOffset : 0,
              },
            ]}
          >
            <View style={styles.handle} />

            <View
              style={[styles.header, !showCloseButton && styles.headerNoClose]}
            >
              <View>
                <Text style={styles.headerTitle}>{title}</Text>
                {subtitle && <Text style={styles.headerSub}>{subtitle}</Text>}
              </View>
              {showCloseButton && (
                <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                  <X size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>

            {footer && (
              <View
                style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}
              >
                {footer}
              </View>
            )}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: colors.overlay,
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 24,
      paddingTop: 12,
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      alignSelf: "center",
      marginBottom: 16,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 20,
    },
    headerNoClose: {
      justifyContent: "flex-start",
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: colors.textPrimary,
    },
    headerSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    closeBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
    },
    scrollContent: {
      paddingBottom: 8,
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      marginTop: 8,
    },
  });
