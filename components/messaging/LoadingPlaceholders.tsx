import React, { useMemo } from "react";
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Text,
  TouchableOpacity,
} from "react-native";

import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";

interface RowPlaceholderProps {
  lines?: number;
  avatarSize?: number;
}

const RowPlaceholder: React.FC<RowPlaceholderProps> = ({
  lines = 2,
  avatarSize = 48,
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.rowCard}>
      <View
        style={[
          styles.placeholder,
          {
            width: avatarSize,
            height: avatarSize,
            borderRadius: Math.max(10, avatarSize / 3),
          },
        ]}
      />
      <View style={styles.rowContent}>
        <View style={[styles.placeholder, styles.lineLarge]} />
        {Array.from({ length: lines - 1 }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.placeholder,
              styles.lineSmall,
              index === lines - 2 && { width: "45%" },
            ]}
          />
        ))}
      </View>
    </View>
  );
};

export const ConversationListLoading = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.blockList}>
      {Array.from({ length: 5 }).map((_, index) => (
        <RowPlaceholder key={index} avatarSize={52} />
      ))}
    </View>
  );
};

export const ContactsLoading = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.blockList}>
      {Array.from({ length: 7 }).map((_, index) => (
        <RowPlaceholder key={index} avatarSize={36} />
      ))}
    </View>
  );
};

export const MessageThreadLoading = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.threadContainer}>
      <ActivityIndicator color={colors.accent} />
      <Text style={styles.threadText}>Chargement des messages...</Text>
      <View style={styles.threadBubbles}>
        <View style={[styles.chatBubble, styles.chatBubbleLeft]} />
        <View style={[styles.chatBubble, styles.chatBubbleRight]} />
        <View
          style={[styles.chatBubble, styles.chatBubbleLeft, { width: "55%" }]}
        />
        <View
          style={[styles.chatBubble, styles.chatBubbleRight, { width: "68%" }]}
        />
      </View>
    </View>
  );
};

interface MessagingEmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const MessagingEmptyState: React.FC<MessagingEmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{description}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity
          style={styles.emptyActionButton}
          onPress={onAction}
          activeOpacity={0.8}
        >
          <Text style={styles.emptyActionText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    blockList: {
      paddingHorizontal: 20,
      gap: 10,
    },
    rowCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      padding: 12,
      gap: 12,
    },
    rowContent: {
      flex: 1,
      gap: 8,
    },
    placeholder: {
      backgroundColor: colors.surfaceTertiary,
    },
    lineLarge: {
      height: 12,
      borderRadius: 6,
      width: "72%",
    },
    lineSmall: {
      height: 10,
      borderRadius: 5,
      width: "88%",
    },
    threadContainer: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: 16,
      paddingTop: 28,
      gap: 10,
    },
    threadText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    threadBubbles: {
      width: "100%",
      marginTop: 8,
      gap: 8,
      paddingHorizontal: 4,
    },
    chatBubble: {
      height: 42,
      borderRadius: 14,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      width: "72%",
    },
    chatBubbleLeft: {
      alignSelf: "flex-start",
    },
    chatBubbleRight: {
      alignSelf: "flex-end",
    },
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 24,
      paddingVertical: 36,
      gap: 8,
    },
    emptyTitle: {
      fontSize: 18,
      color: colors.textPrimary,
      fontWeight: "700",
      textAlign: "center",
    },
    emptyText: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
    },
    emptyActionButton: {
      marginTop: 6,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 12,
      backgroundColor: colors.accentLight,
    },
    emptyActionText: {
      color: colors.accent,
      fontWeight: "700",
      fontSize: 13,
    },
  });
