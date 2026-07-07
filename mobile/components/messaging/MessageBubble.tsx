import React, { useMemo } from "react";
import { View, Text, StyleSheet, Image } from "react-native";
import { Check, CheckCheck } from "lucide-react-native";
import Animated, {
  FadeInRight,
  FadeInLeft,
  useReducedMotion,
} from "react-native-reanimated";

import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";

interface MessageBubbleProps {
  id: string;
  content: string;
  timestamp: Date;
  isOwn: boolean;
  senderName?: string;
  senderAvatar?: string;
  isRead?: boolean;
  attachment?: {
    type: "image" | "file";
    url: string;
    name?: string;
  };
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  content,
  timestamp,
  isOwn,
  senderName,
  senderAvatar,
  isRead,
  attachment,
}) => {
  const { colors, isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const formatTime = (date: Date) => {
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  };

  return (
    <Animated.View
      entering={
        reduceMotion
          ? undefined
          : isOwn
            ? FadeInRight.duration(180)
            : FadeInLeft.duration(180)
      }
      style={[
        styles.container,
        isOwn ? styles.containerOwn : styles.containerOther,
      ]}
    >
      {!isOwn && senderAvatar && (
        <View style={styles.avatarContainer}>
          <Image source={{ uri: senderAvatar }} style={styles.avatar} />
        </View>
      )}

      <View style={styles.bubbleWrapper}>
        {!isOwn && senderName && (
          <Text style={styles.senderName}>{senderName}</Text>
        )}

        <View
          style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubbleOther]}
        >
          {attachment && attachment.type === "image" && (
            <View style={styles.imageContainer}>
              <Image
                source={{ uri: attachment.url }}
                style={styles.imageAttachment}
                resizeMode="cover"
              />
            </View>
          )}

          {content && (
            <Text style={[styles.text, isOwn && styles.textOwn]}>
              {content}
            </Text>
          )}

          <View style={styles.footer}>
            <Text
              style={[
                styles.timestamp,
                isOwn ? styles.timestampOwn : styles.timestampOther,
              ]}
            >
              {formatTime(timestamp)}
            </Text>
            {isOwn && (
              <View style={styles.readStatus}>
                {isRead ? (
                  <CheckCheck size={14} color="white" />
                ) : (
                  <Check size={14} color="white" />
                )}
              </View>
            )}
          </View>
        </View>
      </View>
    </Animated.View>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flexDirection: "row",
      marginBottom: 4,
      paddingHorizontal: 10,
    },
    containerOwn: {
      justifyContent: "flex-end",
    },
    containerOther: {
      justifyContent: "flex-start",
    },
    avatarContainer: {
      marginRight: 6,
      alignSelf: "flex-end",
      marginBottom: 2,
    },
    avatar: {
      width: 24,
      height: 24,
      borderRadius: 7,
      backgroundColor: colors.surfaceTertiary,
    },
    bubbleWrapper: {
      maxWidth: "75%",
    },
    senderName: {
      fontSize: 11,
      color: colors.textSecondary,
      marginBottom: 2,
      marginLeft: 4,
      fontWeight: "600",
    },
    bubble: {
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    bubbleOwn: {
      backgroundColor: colors.accent,
      borderBottomRightRadius: 4,
    },
    bubbleOther: {
      backgroundColor: isDark
        ? colors.surfaceTertiary
        : colors.surfaceSecondary,
      borderBottomLeftRadius: 4,
      borderWidth: 1,
      borderColor: isDark ? colors.border : colors.surfaceTertiary,
    },
    text: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.textPrimary,
    },
    textOwn: {
      color: "white",
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      marginTop: 4,
      gap: 4,
    },
    timestamp: {
      fontSize: 10,
      color: colors.textMuted,
    },
    timestampOther: {
      color: colors.textSecondary,
    },
    timestampOwn: {
      color: "rgba(255,255,255,0.7)",
    },
    readStatus: {
      marginLeft: 2,
    },
    imageContainer: {
      marginBottom: 8,
      borderRadius: 12,
      overflow: "hidden",
    },
    imageAttachment: {
      width: "100%",
      height: 180,
      borderRadius: 12,
    },
  });
