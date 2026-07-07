import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  User,
  LogOut,
  ChevronRight,
  Settings,
  Star,
  Award,
  Calendar,
  BookOpen,
  Gamepad2,
} from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { clearPersistedAuth } from "@/store/slices/authSlice";
import { useLogout, useProfile } from "@/hooks/api/auth";
import { AnimatedSection } from "@/components/ui";
import { useActivities, usePerformance } from "@/hooks/api/performance";
import { useSessions } from "@/hooks/api/sessions";

export default function ChildProfileScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const logoutMutation = useLogout();
  const { data: profile, refetch: refetchProfile } = useProfile();
  const childId = profile?.child?.id ?? "";
  const { data: activitiesData = [], refetch: refetchActivities } =
    useActivities(childId, 100);
  const { data: performanceData, refetch: refetchPerformance } =
    usePerformance(childId);
  const { data: sessionsData = [], refetch: refetchSessions } = useSessions();

  useFocusEffect(
    React.useCallback(() => {
      refetchProfile();
      refetchActivities();
      refetchPerformance();
      refetchSessions();
    }, [
      refetchProfile,
      refetchActivities,
      refetchPerformance,
      refetchSessions,
    ]),
  );
  const mySessionsCount = (
    Array.isArray(sessionsData) ? sessionsData : []
  ).filter(
    (session) => session?.childId === childId || session?.child?.id === childId,
  ).length;

  const gamesPlayed = activitiesData.filter(
    (a) => a.activityType === "game",
  ).length;
  const lessonsCompleted = activitiesData.filter(
    (a) => a.activityType === "lesson",
  ).length;
  const streakDays = performanceData?.learningStreakDays ?? 0;
  const earnedBadges = [
    (performanceData?.avgScore ?? 0) >= 60,
    (performanceData?.attendanceRate ?? 0) >= 70,
    activitiesData.length >= 5,
    (performanceData?.avgScore ?? 0) >= 85,
  ].filter(Boolean).length;

  const menuItems = [
    {
      icon: <Settings size={22} color={colors.textSecondary} />,
      title: "Paramètres",
      onPress: () => router.push("/child/settings"),
    },
  ];

  const stats = [
    {
      label: "Leçons",
      value: String(lessonsCompleted || mySessionsCount),
      Icon: BookOpen,
      color: "#6366F1",
    },
    {
      label: "Jeux",
      value: String(gamesPlayed),
      Icon: Gamepad2,
      color: "#0EA5E9",
    },
    {
      label: "Série",
      value: String(streakDays),
      Icon: Calendar,
      color: "#6366F1",
    },
    {
      label: "Badges",
      value: String(earnedBadges),
      Icon: Award,
      color: "#0EA5E9",
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header avec avatar */}
        <AnimatedSection delay={100} style={styles.profileHeader}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarInner}>
              {user?.name ? (
                <Text style={styles.avatarInitial}>
                  {user.name.charAt(0).toUpperCase()}
                </Text>
              ) : (
                <User size={50} color={colors.accent} />
              )}
            </View>
          </View>

          <Text style={styles.profileName} numberOfLines={1}>
            {user?.name || "Élève"}
          </Text>
          <Text style={styles.profileRole} numberOfLines={1}>
            {user?.grade ?? "Élève"} ·{" "}
            {Math.round(performanceData?.attendanceRate ?? 0)}% présence
          </Text>

          <View style={styles.pointsBadge}>
            <Star size={16} color="#F59E0B" fill="#F59E0B" />
            <Text style={styles.pointsText}>
              {Math.round(performanceData?.avgScore ?? 0)} points
            </Text>
          </View>
        </AnimatedSection>

        {/* Stats en grille */}
        <View style={styles.statsGrid}>
          {stats.map((stat, index) => (
            <View key={index} style={styles.statCard}>
              <View
                style={[
                  styles.statIcon,
                  { backgroundColor: stat.color + "15" },
                ]}
              >
                <stat.Icon size={20} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Section Menu */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Préférences</Text>

          <View style={styles.menuBox}>
            {menuItems.map((item, index) => (
              <Pressable
                key={index}
                onPress={item.onPress}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                style={({ pressed }) => [
                  styles.menuItem,
                  pressed && styles.menuItemPressed,
                  index === menuItems.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <View style={styles.menuIconBox}>{item.icon}</View>
                <Text style={styles.menuItemTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <ChevronRight size={18} color={colors.divider} />
              </Pressable>
            ))}
          </View>
        </View>

        {/* Déconnexion */}
        <AnimatedSection delay={400} style={styles.logoutWrapper}>
          <Pressable
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && styles.btnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Se déconnecter"
            onPress={() => {
              Alert.alert(
                "Se déconnecter ?",
                "Tu devras te reconnecter pour revenir.",
                [
                  { text: "Annuler", style: "cancel" },
                  {
                    text: "Déconnexion",
                    style: "destructive",
                    onPress: async () => {
                      await logoutMutation.mutateAsync().catch(() => {});
                      dispatch(clearPersistedAuth() as any);
                      router.replace("/sign-in");
                    },
                  },
                ],
              );
            }}
          >
            <LogOut size={20} color="#EF4444" />
            <Text style={styles.logoutText}>Déconnexion</Text>
          </Pressable>
          <Text style={styles.versionText}>
            Oumi&apos;School • Version 1.0.2
          </Text>
        </AnimatedSection>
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
    profileHeader: {
      alignItems: "center",
      paddingTop: 20,
      marginBottom: 24,
    },
    avatarWrapper: {
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
    },
    avatarInner: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
    },
    avatarInitial: {
      fontFamily: FONTS.fredoka,
      fontSize: 38,
      fontWeight: "800",
      color: colors.accent,
    },
    profileName: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 4,
      paddingHorizontal: 24,
      textAlign: "center",
    },
    profileRole: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: colors.textSecondary,
      marginBottom: 12,
    },
    pointsBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#FFFBEB",
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 30,
      borderWidth: 1,
      borderColor: "#FEF3C7",
    },
    pointsText: {
      fontFamily: FONTS.fredoka,
      fontSize: 13,
      color: "#B45309",
    },

    // Stats Grid
    statsGrid: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingHorizontal: 24,
      marginBottom: 32,
    },
    statCard: {
      alignItems: "center",
      width: 70,
    },
    statIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 8,
    },
    statValue: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    statLabel: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: "600",
    },

    // Section
    section: {
      paddingHorizontal: 24,
      marginBottom: 24,
    },
    sectionTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 12,
    },

    // Menu
    menuBox: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      overflow: "hidden",
    },
    menuItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    menuItemPressed: {
      backgroundColor: colors.surfaceSecondary,
    },
    menuIconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceTertiary,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    menuItemTitle: {
      flex: 1,
      fontFamily: FONTS.secondary,
      fontSize: 15,
      color: colors.textPrimary,
      fontWeight: "600",
    },

    // Logout
    logoutWrapper: {
      marginTop: 20,
      alignItems: "center",
    },
    logoutButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: 30,
      backgroundColor: "#FEF2F2",
    },
    logoutText: {
      fontFamily: FONTS.fredoka,
      fontSize: 15,
      color: "#EF4444",
    },
    versionText: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.divider,
      marginTop: 16,
    },
    btnPressed: {
      opacity: 0.7,
      transform: [{ scale: 0.98 }],
    },
  });
