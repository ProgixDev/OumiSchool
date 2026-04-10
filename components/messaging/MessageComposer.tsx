import React, { useState, useMemo } from "react";
import { View, TextInput, StyleSheet, TouchableOpacity } from "react-native";
import { Send, Paperclip, Image as ImageIcon } from "lucide-react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";

interface MessageComposerProps {
  onSend: (message: string) => void;
  onAttachment?: () => void;
  onImagePick?: () => void;
  placeholder?: string;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({
  onSend,
  onAttachment,
  onImagePick,
  placeholder = "Écrire un message...",
}) => {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [message, setMessage] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const sendPressScale = useSharedValue(1);

  const handleSend = () => {
    if (message.trim()) {
      onSend(message.trim());
      setMessage("");
    }
  };

  const canSend = message.trim().length > 0;
  const sendButtonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduceMotion ? 1 : sendPressScale.value }],
    opacity: withTiming(canSend ? 1 : 0.9, {
      duration: reduceMotion ? 0 : 120,
    }),
  }));

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(180)}
      style={styles.container}
    >
      <View style={styles.inputWrapper}>
        <View
          style={[
            styles.inputContainer,
            isFocused && styles.inputContainerFocused,
          ]}
        >
          {/* Boutons à gauche */}
          <View style={styles.leftActions}>
            {onImagePick && (
              <TouchableOpacity
                style={styles.iconButton}
                onPress={onImagePick}
                activeOpacity={0.7}
              >
                <ImageIcon size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}

            {onAttachment && (
              <TouchableOpacity
                style={styles.iconButton}
                onPress={onAttachment}
                activeOpacity={0.7}
              >
                <Paperclip size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {/* Champ de texte */}
          <TextInput
            style={styles.input}
            value={message}
            onChangeText={setMessage}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={1000}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
          />
        </View>

        {/* Bouton d'envoi */}
        <Animated.View style={sendButtonAnimatedStyle}>
          <TouchableOpacity
            style={[styles.sendButton, canSend && styles.sendButtonActive]}
            onPress={handleSend}
            onPressIn={() => {
              if (reduceMotion || !canSend) return;
              sendPressScale.value = withTiming(0.94, { duration: 70 });
            }}
            onPressOut={() => {
              if (reduceMotion) return;
              sendPressScale.value = withTiming(1, { duration: 120 });
            }}
            disabled={!canSend}
            activeOpacity={0.9}
          >
            <Send size={18} color={canSend ? "white" : colors.textSecondary} />
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceTertiary,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 8,
    },
    inputContainer: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 24,
      paddingHorizontal: 4,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    inputContainerFocused: {
      borderColor: colors.accent,
    },
    leftActions: {
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: 4,
    },
    iconButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    input: {
      flex: 1,
      fontSize: 14,
      color: colors.textPrimary,
      maxHeight: 100,
      minHeight: 34,
      paddingVertical: 6,
      paddingHorizontal: 4,
    },

    sendButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 1,
    },
    sendButtonActive: {
      backgroundColor: colors.accent,
    },
  });
