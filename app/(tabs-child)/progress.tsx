import React, { useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import {
  Trophy,
  Star,
  Calculator,
  FileText,
  FlaskConical,
  BookOpen,
  Flame,
  ChevronRight,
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
  const { data: activitiesData = [] } = useActivities(childId, 10);
  const { data: recommendationsData } = useRecommendations(childId);
  const recommendations = recommendationsData?.recommendations ?? [];
  const subjectNameById = new Map(
    recommendations.map((item) => [item.subjectId, item.subjectName]),
  );

  const subjectProgress = (performanceData?.subjectPerformance ?? []).map(
    (item) => {
      const subject = item.subjectId
        ? (subjectNameById.get(item.subjectId) ?? "Matière")
        : "Général";
      return {
        subject,
        progress: item.avgScore,
        Icon: iconForSubject(subject),
        color: getSubjectColor(subject),
      };
    },
  );

  const badges = [
    {
      id: 1,
      Icon: Flame,
      label: `${Math.round(performanceData?.attendanceRate ?? 0)}% présence`,
      earned: (performanceData?.attendanceRate ?? 0) >= 70,
    },
    {
      id: 2,
      Icon: Star,
      label: `${Math.round(performanceData?.avgScore ?? 0)} pts`,
      earned: (performanceData?.avgScore ?? 0) >= 60,
    },
    {
      id: 3,
      Icon: Trophy,
      label: "Champion",
      earned: (performanceData?.avgScore ?? 0) >= 85,
    },
    {
      id: 4,
      Icon: BookOpen,
      label: `${activitiesData.length} activités`,
      earned: activitiesData.length >= 5,
    },
  ];

  const recentActivities = activitiesData.map((activity) => ({
    id: activity.id,
    title: activity.title ?? activity.activityType,
    subject: activity.subject?.name ?? "Cours",
    date: new Date(activity.recordedAt).toLocaleDateString("fr-FR"),
    color: getSubjectColor(activity.subject?.name ?? activity.activityType),
  }));

  const overallProgress = Math.round(performanceData?.avgScore ?? 0);

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header avec cercle de progression */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.headerLabel}>PROGRESSION</Text>
              <Text style={styles.headerTitle}>
                Bravo, {user?.name || "Élève"} !
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.historyButton,
                pressed && styles.btnPressed,
              ]}
              onPress={() => {}}
            >
              <Text style={styles.historyButtonText}>Historique</Text>
              <ChevronRight size={16} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.mainProgressContainer}>
            <View style={styles.circleOuter}>
              <View style={styles.circleInner}>
                <Text style={styles.percentText}>{overallProgress}%</Text>
                <Text style={styles.percentLabel}>complété</Text>
              </View>
            </View>
            <View style={styles.streakContainer}>
              <Flame size={20} color="#F97316" />
              <Text style={styles.streakText}>5 jours de suite !</Text>
            </View>
          </View>
        </View>

        {/* Badges Section - Design épuré */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Tes badges</Text>
            <Pressable onPress={() => {}}>
              <Text style={styles.viewAll}>Voir tout</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.badgesContainer}
          >
            {badges.map((badge) => (
              <View
                key={badge.id}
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
          {subjectProgress.map((item, index) => (
            <AnimatedSection key={item.subject} delay={200 + index * 100}>
              <Pressable
                style={({ pressed }) => [
                  styles.subjectCard,
                  pressed && styles.btnPressed,
                ]}
                onPress={() => {}}
              >
                <View style={styles.subjectInfo}>
                  <View
                    style={[
                      styles.miniIcon,
                      { backgroundColor: colors.accentLight },
                    ]}
                  >
                    <item.Icon size={18} color={colors.accent} />
                  </View>
                  <View style={styles.subjectTextContainer}>
                    <Text style={styles.subjectName}>{item.subject}</Text>
                    <View style={styles.subjectProgressRow}>
                      <View style={styles.barContainer}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${item.progress}%`,
                              backgroundColor: colors.accent,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.subjectValue}>{item.progress}%</Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            </AnimatedSection>
          ))}
        </View>

        {/* Activités récentes */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Activités récentes</Text>
            <Pressable onPress={() => {}}>
              <Text style={styles.viewAll}>Voir tout</Text>
            </Pressable>
          </View>

          {recentActivities.map((activity) => (
            <Pressable
              key={activity.id}
              style={({ pressed }) => [
                styles.activityCard,
                pressed && styles.btnPressed,
              ]}
            >
              <View style={styles.activityContent}>
                <View
                  style={[
                    styles.activityDot,
                    { backgroundColor: activity.color },
                  ]}
                />
                <View style={styles.activityInfo}>
                  <Text style={styles.activityTitle}>{activity.title}</Text>
                  <Text style={styles.activityMeta}>
                    {activity.subject} • {activity.date}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.divider} />
              </View>
            </Pressable>
          ))}
        </View>

        {/* Bouton pour voir plus */}
        <Pressable
          style={({ pressed }) => [
            styles.viewMoreButton,
            pressed && styles.btnPressed,
          ]}
          onPress={() => {}}
        >
          <Text style={styles.viewMoreText}>Voir toutes les statistiques</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    scrollContent: { paddingBottom: 100 },

    // Header
    header: {
      paddingHorizontal: 24,
      paddingTop: 60,
      marginBottom: 24,
    },
    headerTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 20,
    },
    headerLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.textMuted,
      letterSpacing: 1.2,
      fontWeight: "700",
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: colors.textPrimary,
      marginTop: 2,
    },
    historyButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    historyButtonText: {
      fontSize: 13,
      color: colors.textSecondary,
      marginRight: 4,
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
    streakContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 16,
      backgroundColor: "#FEF3C7",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 25,
    },
    streakText: {
      fontSize: 14,
      fontWeight: "600",
      color: "#92400E",
    },

    // Sections
    section: {
      paddingHorizontal: 24,
      marginBottom: 28,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    sectionTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
    },
    viewAll: {
      fontSize: 14,
      color: colors.accent,
      fontWeight: "600",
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

    // View More Button
    viewMoreButton: {
      marginHorizontal: 24,
      marginTop: 8,
      marginBottom: 20,
      backgroundColor: colors.surfaceSecondary,
      paddingVertical: 14,
      borderRadius: 25,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    viewMoreText: {
      color: colors.accent,
      fontSize: 14,
      fontWeight: "600",
    },
    btnPressed: {
      opacity: 0.7,
      transform: [{ scale: 0.98 }],
    },
  });
