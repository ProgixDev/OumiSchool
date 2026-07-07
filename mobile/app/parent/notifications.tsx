import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  Modal,
  Pressable,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Award,
  MessageSquare,
  Bell,
  BellOff,
  Check,
  X,
} from "lucide-react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";

import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { FeedbackModal } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useDismissNotification,
} from "@/hooks/api/notifications";
import type { Notification as ApiNotification } from "@/hooks/api/notifications/api";

interface Notification {
  id: string;
  type: "assignment" | "progress" | "achievement" | "message" | "reminder";
  title: string;
  message: string;
  time: string;
  date: string;
  read: boolean;
}

function mapNotificationType(type: string): Notification["type"] {
  const key = type.toLowerCase();
  if (key.includes("message")) return "message";
  if (key.includes("assign") || key.includes("session")) return "assignment";
  if (key.includes("progress")) return "progress";
  if (key.includes("achievement") || key.includes("badge"))
    return "achievement";
  return "reminder";
}

function formatRelativeTime(dateInput: string): string {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "Récemment";
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.max(1, Math.floor(diffMs / 60000));
  if (diffMin < 60) return `Il y a ${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Il y a ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return `Il y a ${diffDays}j`;
}

function groupDateLabel(dateInput: string): string {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "Autres";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const notificationDay = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const diffDays = Math.floor(
    (today.getTime() - notificationDay.getTime()) / 86400000,
  );
  if (diffDays === 0) return "TODAY";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString("fr-FR");
}

function adaptNotification(notification: ApiNotification): Notification {
  const createdAt = notification.createdAt ?? "";
  return {
    id: notification.id,
    type: mapNotificationType(notification.type),
    title: notification.title || "Notification",
    message: notification.body || "",
    time: formatRelativeTime(createdAt),
    date: groupDateLabel(createdAt),
    read: !!notification.readAt,
  };
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { data: notificationsData = [], isLoading } = useNotifications();
  const markOneRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const dismissMutation = useDismissNotification();
  const [pendingReadIds, setPendingReadIds] = useState<Set<string>>(new Set());
  const [pendingDismissIds, setPendingDismissIds] = useState<Set<string>>(
    new Set(),
  );
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    visible: boolean;
    type: "error" | "success" | "info" | "warning";
    title: string;
    message: string;
    primaryLabel?: string;
    onPrimaryPress?: () => void;
  } | null>(null);

  const showFeedback = (
    type: "error" | "success" | "info" | "warning",
    title: string,
    message: string,
    opts?: { primaryLabel?: string; onPrimaryPress?: () => void },
  ) => {
    setFeedback({ visible: true, type, title, message, ...opts });
  };
  const closeFeedback = () => setFeedback(null);

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const notifications = useMemo(
    () => notificationsData.map(adaptNotification),
    [notificationsData],
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  const getNotificationIcon = (type: Notification["type"]) => {
    const iconColor = "#FFF";
    const iconSize = 24;
    switch (type) {
      case "assignment":
        return <Calendar size={iconSize} color={iconColor} />;
      case "progress":
        return <BookOpen size={iconSize} color={iconColor} />;
      case "achievement":
        return <Award size={iconSize} color={iconColor} />;
      case "message":
        return <MessageSquare size={iconSize} color={iconColor} />;
      case "reminder":
        return <Bell size={iconSize} color={iconColor} />;
      default:
        return <Bell size={iconSize} color={iconColor} />;
    }
  };

  const getNotificationColor = (type: Notification["type"]) => {
    switch (type) {
      case "assignment":
        return "#3B82F6"; // Blue - Calendar/Plan
      case "progress":
        return COLORS.primary.DEFAULT; // Primary - Main actions
      case "achievement":
        return "#8B5CF6"; // Purple - AI/Coach
      case "message":
        return "#10B981"; // Green - Messages
      case "reminder":
        return "#F59E0B"; // Orange - Subscription/Pricing
      default:
        return COLORS.neutral[500];
    }
  };

  const handleMarkAsRead = async (id: string) => {
    const current = notifications.find(
      (notification) => notification.id === id,
    );
    if (!current || current.read || pendingReadIds.has(id)) return;
    setPendingReadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    await markOneRead
      .mutateAsync(id)
      .catch((err) => {
        console.warn("Failed to mark notification as read:", err);
        showFeedback(
          "error",
          "Erreur",
          "Impossible de marquer la notification comme lue",
        );
      })
      .finally(() => {
        setPendingReadIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      });
  };

  const handleMarkAllAsRead = async () => {
    if (!notifications.some((notification) => !notification.read)) return;
    await markAllRead.mutateAsync().catch((err) => {
      console.warn("Failed to mark all notifications as read:", err);
      showFeedback(
        "error",
        "Erreur",
        "Impossible de marquer les notifications comme lues",
      );
    });
  };

  const handleDismiss = async (id: string) => {
    if (pendingDismissIds.has(id)) return;
    setPendingDismissIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    await dismissMutation
      .mutateAsync(id)
      .catch((err) => {
        console.warn("Failed to dismiss notification:", err);
        showFeedback(
          "error",
          "Erreur",
          "Impossible de supprimer la notification",
        );
      })
      .finally(() => {
        setPendingDismissIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      });
  };

  // Group notifications by date
  const groupedNotifications = useMemo(
    () =>
      notifications.reduce(
        (groups, notification) => {
          const date = notification.date;
          if (!groups[date]) {
            groups[date] = [];
          }
          groups[date].push(notification);
          return groups;
        },
        {} as Record<string, Notification[]>,
      ),
    [notifications],
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor={colors.background}
      />

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary.DEFAULT} />
        </View>
      ) : (
        <>
          {/* Organic blob background */}
          <View style={styles.blobContainer}>
            <View style={[styles.blob, styles.blob1]} />
            <View style={[styles.blob, styles.blob2]} />
          </View>

          {/* Header */}
          <Animated.View
            entering={FadeInDown.delay(100).duration(600).springify()}
            style={styles.header}
          >
            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <ArrowLeft size={22} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Text style={styles.headerTitle}>Notifications</Text>
              {unreadCount > 0 && (
                <View style={styles.headerBadge}>
                  <Text style={styles.headerBadgeText}>
                    {unreadCount} non lues
                  </Text>
                </View>
              )}
            </View>
            {unreadCount > 0 ? (
              <TouchableOpacity
                style={styles.headerMarkAllButton}
                onPress={() =>
                  setConfirmAction({
                    title: "Tout marquer comme lu",
                    message:
                      "Voulez-vous marquer toutes les notifications comme lues ?",
                    confirmLabel: "Oui, marquer tout",
                    onConfirm: handleMarkAllAsRead,
                  })
                }
                disabled={markAllRead.isPending}
              >
                {markAllRead.isPending ? (
                  <ActivityIndicator size="small" color="#10B981" />
                ) : (
                  <Check size={14} color="#10B981" />
                )}
                <Text style={styles.headerMarkAllText}>Tout lire</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.placeholder} />
            )}
          </Animated.View>

          {/* Notifications List */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {notifications.length === 0 ? (
              <Animated.View
                entering={FadeInDown.duration(320)}
                style={styles.emptyState}
              >
                <View style={styles.emptyStateIconWrap}>
                  <BellOff size={30} color={colors.textMuted} />
                </View>
                <Text style={styles.emptyStateTitle}>Aucune notification</Text>
                <Text style={styles.emptyStateText}>
                  Vous êtes à jour. Les nouvelles notifications apparaîtront
                  ici.
                </Text>
              </Animated.View>
            ) : (
              Object.entries(groupedNotifications).map(
                ([date, notifs], groupIndex) => (
                  <Animated.View
                    key={date}
                    entering={FadeInDown.delay(140 + groupIndex * 80)
                      .duration(400)
                      .springify()}
                    style={styles.dateGroup}
                  >
                    <View style={styles.dateHeader}>
                      <Text style={styles.dateText}>
                        {date === "TODAY"
                          ? "AUJOURD'HUI"
                          : date === "Yesterday"
                            ? "Hier"
                            : date}
                      </Text>
                    </View>

                    <View style={styles.notificationsCard}>
                      {notifs.map((notification, index) => {
                        const isPendingRead = pendingReadIds.has(
                          notification.id,
                        );
                        const isPendingDismiss = pendingDismissIds.has(
                          notification.id,
                        );
                        return (
                          <Animated.View
                            key={notification.id}
                            entering={FadeInDown.delay(index * 45).duration(
                              220,
                            )}
                            exiting={FadeOut.duration(120)}
                            style={[
                              styles.notificationItem,
                              index !== notifs.length - 1 &&
                                styles.notificationItemBorder,
                            ]}
                          >
                            <View
                              style={[
                                styles.notificationIcon,
                                {
                                  backgroundColor: getNotificationColor(
                                    notification.type,
                                  ),
                                },
                              ]}
                            >
                              {getNotificationIcon(notification.type)}
                            </View>

                            <View style={styles.notificationContent}>
                              <View style={styles.notificationTop}>
                                <Text style={styles.notificationTitle}>
                                  {notification.title}
                                </Text>
                                {!notification.read && (
                                  <View style={styles.unreadDot} />
                                )}
                              </View>
                              <Text style={styles.notificationMessage}>
                                {notification.message}
                              </Text>
                              <Text style={styles.notificationTime}>
                                {notification.time}
                              </Text>
                            </View>

                            <View style={styles.notificationActions}>
                              {!notification.read && (
                                <TouchableOpacity
                                  onPress={() =>
                                    void handleMarkAsRead(notification.id)
                                  }
                                  style={[
                                    styles.actionButton,
                                    isPendingRead &&
                                      styles.actionButtonDisabled,
                                  ]}
                                  disabled={isPendingRead || isPendingDismiss}
                                  hitSlop={{
                                    top: 10,
                                    bottom: 10,
                                    left: 10,
                                    right: 10,
                                  }}
                                >
                                  {isPendingRead ? (
                                    <ActivityIndicator
                                      size="small"
                                      color="#4ADE80"
                                    />
                                  ) : (
                                    <Check size={18} color="#4ADE80" />
                                  )}
                                </TouchableOpacity>
                              )}
                              <TouchableOpacity
                                onPress={() =>
                                  void handleDismiss(notification.id)
                                }
                                style={[
                                  styles.actionButton,
                                  isPendingDismiss &&
                                    styles.actionButtonDisabled,
                                ]}
                                disabled={isPendingDismiss}
                                hitSlop={{
                                  top: 10,
                                  bottom: 10,
                                  left: 10,
                                  right: 10,
                                }}
                              >
                                {isPendingDismiss ? (
                                  <ActivityIndicator
                                    size="small"
                                    color={colors.textSecondary}
                                  />
                                ) : (
                                  <X size={18} color="#8E8E93" />
                                )}
                              </TouchableOpacity>
                            </View>
                          </Animated.View>
                        );
                      })}
                    </View>
                  </Animated.View>
                ),
              )
            )}
          </ScrollView>
        </>
      )}

      {confirmAction && (
        <Modal visible transparent animationType="fade">
          <Pressable
            style={styles.confirmOverlay}
            onPress={() => setConfirmAction(null)}
          >
            <Pressable
              style={styles.confirmCard}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.confirmIconCircle}>
                <Check size={22} color="#10B981" />
              </View>
              <Text style={styles.confirmTitle}>{confirmAction.title}</Text>
              <Text style={styles.confirmMessage}>{confirmAction.message}</Text>
              <View style={styles.confirmActions}>
                <TouchableOpacity
                  style={styles.confirmCancelBtn}
                  onPress={() => setConfirmAction(null)}
                >
                  <Text style={styles.confirmCancelText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmPrimaryBtn}
                  onPress={async () => {
                    const action = confirmAction.onConfirm;
                    setConfirmAction(null);
                    await action();
                  }}
                >
                  <Text style={styles.confirmPrimaryText}>
                    {confirmAction.confirmLabel}
                  </Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {feedback && (
        <FeedbackModal
          visible={feedback.visible}
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          primaryLabel={feedback.primaryLabel}
          onPrimaryPress={feedback.onPrimaryPress}
          onDismiss={closeFeedback}
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    // Blob Background
    blobContainer: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 300,
      overflow: "hidden",
    },
    blob: {
      position: "absolute",
      borderRadius: 999,
      opacity: 0.1,
    },
    blob1: {
      width: 200,
      height: 200,
      backgroundColor: "#8B5CF6",
      top: -50,
      right: -50,
    },
    blob2: {
      width: 150,
      height: 150,
      backgroundColor: "#10B981",
      top: 80,
      left: -30,
    },
    // Header
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.card,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: isDark ? "#000" : COLORS.secondary.DEFAULT,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowRadius: 8,
      elevation: 3,
    },
    headerCenter: {
      alignItems: "center",
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
    },
    headerBadge: {
      backgroundColor: "#EF444420",
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 10,
      marginTop: 4,
    },
    headerBadgeText: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: "#EF4444",
      fontWeight: "600",
    },
    placeholder: {
      width: 44,
    },
    headerMarkAllButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      backgroundColor: colors.card,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    headerMarkAllText: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.textPrimary,
      fontWeight: "700",
    },
    // Hero Card
    heroCard: {
      marginHorizontal: 0,
      marginBottom: 24,
      borderRadius: 24,
      overflow: "hidden",
      shadowColor: "#8B5CF6",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 20,
      elevation: 8,
    },
    heroGradient: {
      padding: 24,
      position: "relative",
      overflow: "hidden",
    },
    heroContent: {
      position: "relative",
      zIndex: 1,
    },
    heroTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 8,
    },
    sparkleContainer: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: "rgba(255,255,255,0.2)",
      justifyContent: "center",
      alignItems: "center",
    },
    heroLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: "rgba(255,255,255,0.9)",
      fontWeight: "500",
    },
    heroAmount: {
      fontFamily: FONTS.fredoka,
      fontSize: 48,
      color: COLORS.neutral.white,
      lineHeight: 56,
    },
    heroSuffix: {
      fontSize: 24,
      opacity: 0.9,
    },
    heroBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "rgba(255,255,255,0.15)",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      alignSelf: "flex-start",
      marginTop: 12,
    },
    heroBadgeText: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: "rgba(255,255,255,0.95)",
      fontWeight: "500",
    },
    heroCircle1: {
      position: "absolute",
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: "rgba(255,255,255,0.1)",
      top: -30,
      right: -30,
    },
    heroCircle2: {
      position: "absolute",
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: "rgba(255,255,255,0.08)",
      bottom: -20,
      right: 50,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      padding: 20,
    },
    dateGroup: {
      marginBottom: 24,
    },
    dateHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 14,
    },
    dateText: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    markAsReadText: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: "#10B981",
      fontWeight: "600",
    },
    notificationsCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      overflow: "hidden",
      shadowColor: isDark ? "#000" : COLORS.secondary.DEFAULT,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowRadius: 12,
      elevation: 4,
    },
    notificationItem: {
      flexDirection: "row",
      padding: 16,
      alignItems: "flex-start",
    },
    notificationItemBorder: {
      borderBottomWidth: 1,
      borderBottomColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
    },
    notificationIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 14,
    },
    notificationContent: {
      flex: 1,
      marginRight: 8,
    },
    notificationTop: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 4,
    },
    notificationTitle: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
      flex: 1,
      marginRight: 8,
    },
    unreadDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: COLORS.primary.DEFAULT,
    },
    notificationActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginLeft: 4,
    },
    actionButton: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.input,
      justifyContent: "center",
      alignItems: "center",
    },
    actionButtonDisabled: {
      opacity: 0.7,
    },
    notificationMessage: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 19,
      marginBottom: 6,
    },
    notificationTime: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.textMuted,
    },
    emptyState: {
      marginTop: 40,
      marginHorizontal: 20,
      paddingVertical: 36,
      paddingHorizontal: 22,
      borderRadius: 20,
      alignItems: "center",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyStateIconWrap: {
      width: 62,
      height: 62,
      borderRadius: 31,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    emptyStateTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 6,
    },
    emptyStateText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
      textAlign: "center",
    },
    confirmOverlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    confirmCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 24,
      width: "100%",
      alignItems: "center",
    },
    confirmIconCircle: {
      width: 50,
      height: 50,
      borderRadius: 25,
      backgroundColor: "#DCFCE7",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 14,
    },
    confirmTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 8,
      textAlign: "center",
    },
    confirmMessage: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
      marginBottom: 22,
    },
    confirmActions: {
      width: "100%",
      flexDirection: "row",
      gap: 10,
    },
    confirmCancelBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    confirmCancelText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    confirmPrimaryBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      backgroundColor: "#10B981",
      alignItems: "center",
    },
    confirmPrimaryText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "700",
      color: "#fff",
    },
  });
