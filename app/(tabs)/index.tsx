import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  BookOpen,
  Plus,
  Calendar,
  Sparkles,
  Bell,
  Play,
  Baby,
  MessageSquare,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";

import { THEME } from "@/config/theme";
import { FONTS } from "@/config/fonts";
import { useAppSelector } from "@/store/hooks";
import { useChildren, useChildProgress } from "@/hooks/api/parent";
import { useNotifications } from "@/hooks/api/notifications";
import { useUnreadCount } from "@/hooks/api/messaging";
import { AnimatedProgress } from "@/components/ui/animated-progress";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

function ProgressCard({ childIds }: { childIds: string[] }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const count = childIds.length;

  return (
    <View style={styles.progressCard}>
      <View style={styles.progressHeader}>
        <Text style={styles.progressTitle}>Progression moyenne</Text>
        <View style={styles.progressBadge}>
          <Sparkles size={12} color="white" />
          <Text style={styles.progressBadgeText}>
            {count} enfant{count > 1 ? "s" : ""}
          </Text>
        </View>
      </View>
      {count === 0 ? (
        <>
          <Text style={styles.progressValue}>—</Text>
          <Text style={styles.progressSubtitle}>
            Ajoutez un enfant pour commencer
          </Text>
        </>
      ) : (
        <ProgressValues childIds={childIds} />
      )}
    </View>
  );
}

function ProgressValues({ childIds }: { childIds: string[] }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  // We fetch up to 4 children — hook calls must be stable so we pad the array
  const padded = [...childIds.slice(0, 4), "", "", "", ""].slice(0, 4);
  const p0 = useChildProgress(padded[0] || "__none__");
  const p1 = useChildProgress(padded[1] || "__none__");
  const p2 = useChildProgress(padded[2] || "__none__");
  const p3 = useChildProgress(padded[3] || "__none__");

  const results = [p0, p1, p2, p3].slice(0, childIds.length);
  const allLoading = results.every((r) => r.isLoading);
  const values = results
    .map((r) => r.data?.progress)
    .filter((v): v is number => v != null);
  const avg =
    values.length > 0
      ? Math.round(values.reduce((a, b) => a + b, 0) / values.length)
      : 0;

  if (allLoading) {
    return (
      <View style={{ alignItems: "center", paddingVertical: 8 }}>
        <ActivityIndicator size="small" color="white" />
      </View>
    );
  }

  return (
    <>
      <Text style={styles.progressValue}>{avg}%</Text>
      <Text style={styles.progressSubtitle}>Progression moyenne</Text>
      <View style={styles.progressBarWrapper}>
        <AnimatedProgress
          progress={avg}
          height={6}
          fillColor={colors.textOnPrimary}
          backgroundColor="rgba(255,255,255,0.3)"
          borderRadius={3}
        />
      </View>
    </>
  );
}

function ChildCard({
  child,
  onPress,
}: {
  child: {
    id: string;
    name: string;
    grade: string;
    avatarUrl?: string | null;
    lessonsCompleted: number;
    totalLessons: number;
    scheduledLessons: number;
  };
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { data: progressData, isLoading } = useChildProgress(child.id);
  const progress = progressData?.progress ?? 0;
  const lessonsCompleted =
    progressData?.lessonsCompleted ?? child.lessonsCompleted;
  const totalLessons = progressData?.totalLessons ?? child.totalLessons;
  const scheduledLessons =
    progressData?.scheduledLessons ?? child.scheduledLessons;

  return (
    <HapticPressable
      style={styles.childCard}
      onPress={onPress}
      hapticType="light"
      scale={0.97}
    >
      <View style={styles.childCardHeader}>
        <View style={styles.childAvatarPlaceholder}>
          {child.avatarUrl ? (
            <Image
              source={{
                uri: child.avatarUrl.startsWith("/")
                  ? `${process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000"}${child.avatarUrl}`
                  : child.avatarUrl,
              }}
              style={styles.childAvatarImage}
            />
          ) : (
            <Text style={styles.childAvatarText}>
              {child.name.charAt(0).toUpperCase()}
            </Text>
          )}
        </View>
        <View style={styles.childInfo}>
          <Text style={styles.childName}>{child.name}</Text>
          <Text style={styles.childGrade}>{child.grade}</Text>
        </View>
        <View style={styles.childProgress}>
          <Text style={styles.childProgressText}>{progress}%</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.childStatsLoading}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
      ) : (
        <View style={styles.childStats}>
          <View style={styles.childStat}>
            <BookOpen size={12} color={colors.textSecondary} />
            <Text style={styles.childStatText}>
              {lessonsCompleted}/{totalLessons}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.childStat}>
            <Play
              size={12}
              color={colors.textSecondary}
              fill={colors.textSecondary}
            />
            <Text style={styles.childStatText}>{scheduledLessons} actives</Text>
          </View>
        </View>
      )}
    </HapticPressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const user = useAppSelector((state) => state.auth.user);
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const {
    data: childrenFromApi = [],
    isLoading,
    isError,
    refetch,
  } = useChildren();
  const { data: notifications } = useNotifications();
  const userName = user?.name || user?.email?.split("@")[0] || "Parent";

  const unreadNotifCount =
    notifications?.filter((n: { readAt: string | null }) => !n.readAt).length ??
    0;
  const { data: unreadMsgData } = useUnreadCount();
  const unreadMsgCount = unreadMsgData?.unreadCount ?? 0;

  const children = childrenFromApi.map((child) => ({
    id: child.id,
    name: child.name,
    grade: child.grade,
    avatarUrl: child.avatarUrl,
    lessonsCompleted: 0,
    totalLessons: 0,
    scheduledLessons: 0,
  }));

  const quickActions = [
    {
      icon: <Plus size={20} color={colors.textSecondary} />,
      title: "Ajouter un enfant",
      onPress: () => router.push("/children-tab?openModal=true"),
      hapticType: "medium" as const,
    },
    {
      icon: <Calendar size={20} color={colors.textSecondary} />,
      title: "Plan",
      onPress: () => router.push("/parent/weekly-plan"),
      hapticType: "selection" as const,
    },
    {
      icon: <BookOpen size={20} color={colors.textSecondary} />,
      title: "Mes leçons",
      onPress: () => router.push("/parent/lessons"),
      hapticType: "selection" as const,
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
      >
        {/* Header simple */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerLabel}>Bonjour,</Text>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {userName}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.notificationButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/features/messaging");
              }}
            >
              <MessageSquare size={20} color={colors.textPrimary} />
              {unreadMsgCount > 0 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {unreadMsgCount > 99 ? "99+" : unreadMsgCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.notificationButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/parent/notifications");
              }}
            >
              <Bell size={20} color={colors.textPrimary} />
              {unreadNotifCount > 0 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Progression globale */}
        <ProgressCard childIds={children.map((c) => c.id)} />

        {/* Section Mes enfants */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <Baby size={18} color={THEME.colors.error} />
              <Text style={styles.sectionTitle}>Mes enfants</Text>
            </View>
            <HapticPressable
              onPress={() => router.push("/children-tab")}
              hapticType="selection"
            >
              <Text style={styles.seeAllText}>Voir tout</Text>
            </HapticPressable>
          </View>

          {isLoading ? (
            <View style={styles.childrenLoadingContainer}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={styles.childrenLoadingText}>Chargement...</Text>
            </View>
          ) : isError ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                Impossible de charger les enfants
              </Text>
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => refetch()}
              >
                <Text style={styles.addButtonText}>Réessayer</Text>
              </TouchableOpacity>
            </View>
          ) : children.length > 0 ? (
            <View style={styles.childrenList}>
              {children.slice(0, 2).map((child) => (
                <ChildCard
                  key={child.id}
                  child={child}
                  onPress={() =>
                    router.push(`/parent/child/details?id=${child.id}`)
                  }
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>Aucun enfant ajouté</Text>
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => router.push("/children-tab")}
              >
                <Plus size={16} color="white" />
                <Text style={styles.addButtonText}>Ajouter</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Actions rapides - style grille */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions rapides</Text>
          <HapticPressable
            style={styles.coachCard}
            onPress={() => router.push("/features/ai-coach")}
            hapticType="selection"
            scale={0.97}
          >
            <View style={styles.coachIcon}>
              <Sparkles size={22} color="white" />
            </View>
            <View style={styles.coachText}>
              <Text style={styles.coachTitle}>Coach IA</Text>
              <Text style={styles.coachSubtitle}>
                Posez vos questions, obtenez des conseils
              </Text>
            </View>
          </HapticPressable>
          <View style={styles.quickActionsGrid}>
            {quickActions.map((action, index) => (
              <HapticPressable
                key={index}
                style={styles.quickActionCard}
                onPress={action.onPress}
                hapticType={action.hapticType}
                scale={0.95}
              >
                <View style={styles.quickActionIcon}>{action.icon}</View>
                <Text style={styles.quickActionText}>{action.title}</Text>
              </HapticPressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    scrollContent: {
      paddingBottom: 100,
    },

    // Header
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: THEME.spacing.xxl,
      paddingTop: 20,
      paddingBottom: THEME.spacing.lg,
    },
    headerLeft: {
      flex: 1,
      flexShrink: 1,
      marginRight: 12,
    },
    headerLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 16,
      color: colors.textSecondary,
      fontWeight: "400",
      marginBottom: 2,
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: THEME.spacing.sm,
    },
    notificationButton: {
      width: 44,
      height: 44,
      borderRadius: THEME.radius.md,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
      position: "relative",
    },
    countBadge: {
      position: "absolute",
      top: -4,
      right: -4,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: THEME.colors.error,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 4,
      borderWidth: 2,
      borderColor: colors.surfaceSecondary,
    },
    countBadgeText: {
      fontSize: 10,
      fontWeight: "700",
      color: "white",
    },

    // Progress Card
    progressCard: {
      marginHorizontal: THEME.spacing.xxl,
      marginBottom: THEME.spacing.xxl,
      borderRadius: THEME.radius.xxl,
      overflow: "hidden",
      backgroundColor: colors.accent,
      padding: 20,
    },
    progressBarWrapper: {
      marginTop: THEME.spacing.md,
    },
    progressHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: THEME.spacing.sm,
    },
    progressTitle: {
      fontSize: 14,
      color: "rgba(255,255,255,0.8)",
    },
    progressBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(255,255,255,0.2)",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
    },
    progressBadgeText: {
      fontSize: 12,
      color: "white",
      fontWeight: "600",
    },
    progressValue: {
      fontFamily: FONTS.fredoka,
      fontSize: 42,
      color: "white",
      marginBottom: 4,
    },
    progressSubtitle: {
      fontSize: 13,
      color: "rgba(255,255,255,0.7)",
    },
    childrenLoadingContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 24,
      gap: 8,
    },
    childrenLoadingText: {
      fontSize: 13,
      color: colors.textSecondary,
    },

    // Section
    section: {
      paddingHorizontal: THEME.spacing.xxl,
      marginBottom: 28,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: THEME.spacing.lg,
    },
    sectionTitleContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: THEME.spacing.sm,
    },
    sectionTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: THEME.spacing.md,
    },
    seeAllText: {
      fontSize: 14,
      color: colors.accent,
      fontWeight: "600",
    },

    // Children
    childrenList: {
      gap: THEME.spacing.md,
    },
    childCard: {
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.xl,
      padding: THEME.spacing.lg,
      boxShadow: THEME.shadows.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    childCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: THEME.spacing.md,
    },
    childAvatarPlaceholder: {
      width: 48,
      height: 48,
      borderRadius: THEME.radius.lg,
      marginRight: THEME.spacing.md,
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
    },
    childAvatarText: {
      fontSize: 20,
      fontWeight: "600",
      color: "white",
    },
    childAvatarImage: {
      width: 48,
      height: 48,
      borderRadius: THEME.radius.lg,
    },
    childInfo: {
      flex: 1,
    },
    childName: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    childGrade: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    childProgress: {
      backgroundColor: colors.accentLight,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: THEME.radius.md,
    },
    childProgressText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.accent,
    },
    childStats: {
      flexDirection: "row",
      alignItems: "center",
      gap: THEME.spacing.md,
      paddingTop: THEME.spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    childStat: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    childStatText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    statDivider: {
      width: 1,
      height: 12,
      backgroundColor: colors.border,
    },
    childStatsLoading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingTop: THEME.spacing.md,
    },

    // Empty state
    emptyState: {
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.xl,
      padding: 32,
      alignItems: "center",
      boxShadow: "0 2px 8px rgba(0, 0, 0, 0.04)",
    },
    emptyStateText: {
      fontSize: 15,
      color: colors.textSecondary,
      marginBottom: THEME.spacing.lg,
    },
    addButton: {
      backgroundColor: colors.accent,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 20,
      paddingVertical: THEME.spacing.md,
      borderRadius: 30,
    },
    addButtonText: {
      color: "white",
      fontSize: 14,
      fontWeight: "600",
    },

    // Coach IA
    coachCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.accent,
      borderRadius: THEME.radius.xl,
      padding: THEME.spacing.lg,
      marginBottom: THEME.spacing.lg,
    },
    coachIcon: {
      width: 48,
      height: 48,
      borderRadius: THEME.radius.md,
      backgroundColor: "rgba(255,255,255,0.2)",
      justifyContent: "center",
      alignItems: "center",
      marginRight: THEME.spacing.md,
    },
    coachText: {
      flex: 1,
    },
    coachTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: "white",
      marginBottom: 2,
    },
    coachSubtitle: {
      fontSize: 12,
      color: "rgba(255,255,255,0.8)",
    },

    // Quick Actions
    quickActionsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: THEME.spacing.md,
      marginTop: THEME.spacing.md,
    },
    quickActionCard: {
      flex: 1,
      minWidth: "45%",
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.xl,
      padding: THEME.spacing.lg,
      alignItems: "center",
      boxShadow: THEME.shadows.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    quickActionIcon: {
      width: 48,
      height: 48,
      borderRadius: THEME.radius.md,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    quickActionText: {
      fontSize: 14,
      color: colors.textPrimary,
      fontWeight: "600",
    },
  });
