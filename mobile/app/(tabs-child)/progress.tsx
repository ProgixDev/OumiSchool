import React, { useMemo } from "react";
import { ACTIVITY_TYPE_LABELS } from "@/constants/performance";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Trophy,
  Star,
  Calculator,
  FileText,
  FlaskConical,
  BookOpen,
  Flame,
  Gamepad2,
  GraduationCap,
} from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { useAppSelector } from "@/store/hooks";
import { AnimatedSection } from "@/components/ui";
import {
  useActivities,
  usePerformance,
  useRecommendations,
} from "@/hooks/api/performance";
import { useProfile } from "@/hooks/api/auth";

const SUBJECT_COLORS = ["#6366F1", "#0EA5E9", "#22C55E", "#F59E0B", "#EC4899"];

function getSubjectColor(seed: string): string {
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i);
  return SUBJECT_COLORS[sum % SUBJECT_COLORS.length];
}

function iconForSubject(subject: string) {
  const value = subject.toLowerCase();
  if (value.includes("math")) return Calculator;
  if (value.includes("fran")) return FileText;
  if (value.includes("sci")) return FlaskConical;
  return BookOpen;
}

export default function ChildProgressScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const user = useAppSelector((state) => state.auth.user);
  const { data: profile } = useProfile();
  const childId = profile?.child?.id ?? "";
  const { data: performanceData } = usePerformance(childId);
  const { data: activitiesData = [] } = useActivities(childId, 50);
  const { data: recommendationsData } = useRecommendations(childId);

  const gamesPlayed = activitiesData.filter(
    (a) => a.activityType === "game",
  ).length;
  const lessonsCompleted = activitiesData.filter(
    (a) => a.activityType === "lesson",
  ).length;
  const sessionCount = performanceData?.sessionCount ?? 0;
  const streakDays = performanceData?.learningStreakDays ?? 0;
  const recommendations = recommendationsData?.recommendations ?? [];
  const subjectNameById = new Map(
    recommendations.map((item) => [item.subjectId, item.subjectName]),
  );

  const subjectProgress = (performanceData?.subjectPerformance ?? []).map(
    (item, index) => {
      const subject = item.subjectId
        ? (subjectNameById.get(item.subjectId) ?? "Matière")
        : "Général";
      return {
        id: item.subjectId ?? `subject-${index}`,
        subject,
        progress: item.avgScore,
        Icon: iconForSubject(subject),
        color: getSubjectColor(subject),
      };
    },
  );

  const badges = [
    {
      id: "sessions",
      Icon: GraduationCap,
      label: `${sessionCount} séances`,
      earned: sessionCount >= 1,
    },
    {
      id: "lessons",
      Icon: BookOpen,
      label: `${lessonsCompleted} leçons`,
      earned: lessonsCompleted >= 5,
    },
    {
      id: "games",
      Icon: Gamepad2,
      label: `${gamesPlayed} jeux`,
      earned: gamesPlayed >= 3,
    },
    {
      id: "streak",
      Icon: Flame,
      label: `${streakDays}j d'affilée`,
      earned: streakDays >= 3,
    },
    {
      id: "score60",
      Icon: Star,
      label: `${Math.round(performanceData?.avgScore ?? 0)}% moyenne`,
      earned: (performanceData?.avgScore ?? 0) >= 60,
    },
    {
      id: "champion",
      Icon: Trophy,
      label: "Champion 85%+",
      earned: (performanceData?.avgScore ?? 0) >= 85,
    },
  ];

  const recentActivities = activitiesData.map((activity) => ({
    id: activity.id,
    title: activity.title ?? activity.activityType,
    subject: activity.subject?.name ?? "Cours",
    date: new Date(activity.recordedAt).toLocaleDateString("fr-FR"),
    color: getSubjectColor(activity.subject?.name ?? activity.activityType),
    typeLabel:
      ACTIVITY_TYPE_LABELS[activity.activityType] ?? activity.activityType,
  }));

  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const overallProgress = clamp(
    Math.round(performanceData?.avgScore ?? 0),
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header avec cercle de progression */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.headerLeft}>
              <Text style={styles.headerLabel}>PROGRESSION</Text>
              <Text style={styles.headerTitle} numberOfLines={1}>
                Bravo, {user?.name || "Élève"} !
              </Text>
            </View>
          </View>

          <View style={styles.mainProgressContainer}>
            <View style={styles.circleOuter}>
              <View style={styles.circleInner}>
                <Text style={styles.percentText}>{overallProgress}%</Text>
                <Text style={styles.percentLabel}>complété</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Badges Section - Design épuré */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tes badges</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.badgesContainer}
          >
            {badges.map((badge) => (
              <View
                key={badge.id}
                accessibilityRole="image"
                accessibilityLabel={`${badge.label} ${badge.earned ? "obtenu" : "verrouillé"}`}
                style={[styles.badgeCard, !badge.earned && styles.badgeLocked]}
              >
                <View
                  style={[
                    styles.badgeIconBg,
                    {
                      backgroundColor: badge.earned
                        ? colors.accentLight
                        : colors.surfaceTertiary,
                    },
                  ]}
                >
                  <badge.Icon
                    size={24}
                    color={badge.earned ? colors.accent : colors.divider}
                  />
                </View>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.badgeLabel,
                    !badge.earned && styles.badgeLabelLocked,
                  ]}
                >
                  {badge.label}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Progression par matière - Design carte style photo */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Détail par matière</Text>
          {subjectProgress.length > 0 ? (
            subjectProgress.map((item, index) => {
              const pct = clamp(Math.round(item.progress));
              return (
                <AnimatedSection key={item.id} delay={200 + index * 100}>
                  <View style={styles.subjectCard}>
                    <View style={styles.subjectInfo}>
                      <View
                        style={[
                          styles.miniIcon,
                          { backgroundColor: item.color + "1A" },
                        ]}
                      >
                        <item.Icon size={18} color={item.color} />
                      </View>
                      <View style={styles.subjectTextContainer}>
                        <Text style={styles.subjectName} numberOfLines={1}>
                          {item.subject}
                        </Text>
                        <View style={styles.subjectProgressRow}>
                          <View style={styles.barContainer}>
                            <View
                              style={[
                                styles.barFill,
                                {
                                  width: `${pct}%`,
                                  backgroundColor: item.color,
                                },
                              ]}
                            />
                          </View>
                          <Text style={styles.subjectValue}>{pct}%</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </AnimatedSection>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>
                Termine quelques sessions pour voir tes progrès par matière.
              </Text>
            </View>
          )}
        </View>

        {/* Activités récentes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Activités récentes</Text>

          {recentActivities.length > 0 ? (
            recentActivities.map((activity) => (
              <View key={activity.id} style={styles.activityCard}>
                <View style={styles.activityContent}>
                  <View
                    style={[
                      styles.activityDot,
                      { backgroundColor: activity.color },
                    ]}
                  />
                  <View style={styles.activityInfo}>
                    <Text style={styles.activityTitle} numberOfLines={1}>
                      {activity.title}
                    </Text>
                    <Text style={styles.activityMeta} numberOfLines={1}>
                      {activity.typeLabel} · {activity.subject} ·{" "}
                      {activity.date}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>
                Tes activités apparaîtront ici après ta première session.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    scrollContent: { paddingBottom: 100 },

    // Header
    header: {
      paddingHorizontal: 24,
      paddingTop: 16,
      marginBottom: 24,
    },
    headerTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 20,
    },
    headerLeft: {
      flex: 1,
    },
    headerLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.accent,
      letterSpacing: 1.5,
      fontWeight: "800",
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      fontWeight: "700",
      color: colors.textPrimary,
      marginTop: 4,
    },

    mainProgressContainer: {
      alignItems: "center",
      marginTop: 10,
    },
    circleOuter: {
      width: 140,
      height: 140,
      borderRadius: 70,
      backgroundColor: colors.surfaceTertiary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    circleInner: {
      width: 110,
      height: 110,
      borderRadius: 55,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    percentText: {
      fontFamily: FONTS.fredoka,
      fontSize: 32,
      color: colors.accent,
    },
    percentLabel: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 2,
    },
    // Sections
    section: {
      paddingHorizontal: 24,
      marginBottom: 28,
    },
    sectionTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 12,
    },
    emptyState: {
      paddingVertical: 24,
      paddingHorizontal: 16,
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    emptyText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textMuted,
      textAlign: "center",
    },

    // Badges
    badgesContainer: {
      paddingRight: 24,
      gap: 16,
    },
    badgeCard: {
      width: 70,
      alignItems: "center",
      gap: 8,
    },
    badgeLocked: {
      opacity: 0.5,
    },
    badgeIconBg: {
      width: 56,
      height: 56,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    badgeLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.textPrimary,
      fontWeight: "600",
    },
    badgeLabelLocked: {
      color: colors.textMuted,
    },

    // Subject Cards
    subjectCard: {
      backgroundColor: colors.surface,
      padding: 16,
      borderRadius: 20,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    subjectInfo: {
      flexDirection: "row",
      alignItems: "center",
    },
    miniIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    subjectTextContainer: {
      flex: 1,
    },
    subjectName: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 8,
    },
    subjectProgressRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    barContainer: {
      flex: 1,
      height: 6,
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 3,
      overflow: "hidden",
    },
    barFill: {
      height: "100%",
      borderRadius: 3,
    },
    subjectValue: {
      fontFamily: FONTS.fredoka,
      fontSize: 14,
      color: colors.textPrimary,
      width: 35,
    },

    // Activities
    activityCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    activityContent: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
    },
    activityDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 12,
    },
    activityInfo: {
      flex: 1,
    },
    activityTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 15,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    activityMeta: {
      fontSize: 12,
      color: colors.textMuted,
    },

  });
