import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Linking,
} from "react-native";
import {
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Clock,
  Brain,
  GraduationCap,
  BookOpen,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { useAppSelector } from "@/store/hooks";
import { AnimatedSection } from "@/components/ui";
import { useSessions } from "@/hooks/api/sessions";
import { useMyAssignedLessons } from "@/hooks/api/lessons";
import { resolveSubjectDisplayName } from "@/utils/sessionDisplay";
import { useCalendarEvents } from "@/hooks/api/calendar";
import { useSubjectMap } from "@/hooks/api/subjects";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";

const DAY_META = [
  { jour: "Dim", full: "Dimanche" },
  { jour: "Lun", full: "Lundi" },
  { jour: "Mar", full: "Mardi" },
  { jour: "Mer", full: "Mercredi" },
  { jour: "Jeu", full: "Jeudi" },
  { jour: "Ven", full: "Vendredi" },
  { jour: "Sam", full: "Samedi" },
] as const;

const LESSON_COLORS = [
  "#0EA5E9",
  "#22C55E",
  "#F43F5E",
  "#8B5CF6",
  "#F59E0B",
  "#EC4899",
];

function isSameDate(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getLessonColor(seed: string): string {
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i);
  return LESSON_COLORS[sum % LESSON_COLORS.length];
}

export default function ChildDashboard() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const user = useAppSelector((state) => state.auth.user);
  const { data: sessionsData = [] } = useSessions();
  const { data: assignedLessons = [] } = useMyAssignedLessons();
  const { data: calendarEventsData = [] } = useCalendarEvents();
  const subjectMap = useSubjectMap();
  const [selectedDay, setSelectedDay] = useState(
    DAY_META[new Date().getDay()].jour,
  );
  const [viewMode, setViewMode] = useState<"day" | "week">("day");
  const [weekOffset, setWeekOffset] = useState(0);
  const PROGRAMME_SEMAINE = useMemo(() => {
    const today = new Date();
    const weekSunday = new Date(today);
    weekSunday.setDate(today.getDate() - today.getDay() + weekOffset * 7);
    weekSunday.setHours(0, 0, 0, 0);

    return DAY_META.map((item, index) => {
      const d = new Date(weekSunday);
      d.setDate(weekSunday.getDate() + index);
      return {
        jour: item.jour,
        full: item.full,
        date: String(d.getDate()).padStart(2, "0"),
        fullDate: d,
      };
    });
  }, [weekOffset]);

  const allLessons = useMemo(() => {
    const sessions = Array.isArray(sessionsData) ? sessionsData : [];
    const sessionItems = sessions
      .filter((s) => s.status !== "CANCELLED" && s.status !== "REJECTED")
      .map((session) => {
        const start = new Date(session.startTime);
        const end = new Date(session.endTime);
        const day = DAY_META[start.getDay()].jour;
        const durationMin = Math.max(
          1,
          Math.round((end.getTime() - start.getTime()) / 60000),
        );
        const subject = resolveSubjectDisplayName(
          session as unknown as Record<string, unknown>,
          "Cours",
        );
        const seed = subject || session.id;
        const title =
          (session as any)?.lesson?.title ??
          `${subject} (${session.mode === "online" ? "En ligne" : "Présentiel"})`;
        return {
          id: session.id,
          day,
          startDate: start,
          time: start.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          subject,
          title,
          duration: `${durationMin} min`,
          accent: getLessonColor(seed),
          meetingLink: (session as any).meetingLink ?? null,
          isOnline: session.mode === "online",
          isSelfDirected: false,
          calendarEventId: null as string | null,
        };
      });

    const selfDirectedItems = calendarEventsData
      .filter((e) => e.type === "self_directed")
      .map((e) => {
        const start = new Date(e.startTime);
        const end = e.endTime ? new Date(e.endTime) : null;
        const day = DAY_META[start.getDay()].jour;
        const durationMin = end
          ? Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000))
          : 60;
        const subjectName =
          (e.subjectId ? subjectMap.get(e.subjectId)?.name : null) ??
          "Autonome";
        const accent =
          (e.subjectId ? subjectMap.get(e.subjectId)?.color : null) ??
          "#6366F1";
        return {
          id: e.id,
          day,
          startDate: start,
          time: start.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          subject: subjectName,
          title: e.title,
          duration: `${durationMin} min`,
          accent,
          meetingLink: null,
          isOnline: false,
          isSelfDirected: true,
          calendarEventId: e.id as string | null,
        };
      });

    return [...sessionItems, ...selfDirectedItems].sort(
      (a, b) => a.startDate.getTime() - b.startDate.getTime(),
    );
  }, [sessionsData, calendarEventsData, subjectMap]);

  const filteredLessons = useMemo(() => {
    const weekStart = PROGRAMME_SEMAINE[0].fullDate;
    const weekEnd = PROGRAMME_SEMAINE[6].fullDate;
    const weekLessons = allLessons.filter(
      (l) => l.startDate >= weekStart && l.startDate <= weekEnd,
    );

    if (viewMode === "week") return weekLessons;

    const selectedSlot = PROGRAMME_SEMAINE.find((d) => d.jour === selectedDay);
    if (!selectedSlot) return [];
    return weekLessons.filter((l) =>
      isSameDate(l.startDate, selectedSlot.fullDate),
    );
  }, [allLessons, selectedDay, viewMode, PROGRAMME_SEMAINE]);

  const nextLesson = allLessons.find((l) => l.startDate >= new Date());

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <View style={styles.welcomeRow}>
            <Text style={styles.headerLabel}>OUMI&apos;SCHOOL</Text>
            <Sparkles
              size={12}
              color={COLORS.primary.DEFAULT}
              style={{ marginLeft: 4 }}
            />
          </View>
          <Text style={styles.userName}>Bonjour {user?.name || "Élève"}</Text>
        </View>
        <View style={{ width: 42 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollBody}
      >
        {/* CARD FOCUS (LIVE) - RÉTABLIE */}
        <AnimatedSection delay={100} style={styles.todayCard}>
          <View style={styles.todayContent}>
            <View style={styles.tagLive}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>
                {nextLesson
                  ? nextLesson.isSelfDirected
                    ? "PROCHAINE SESSION AUTONOME"
                    : "PROCHAIN COURS"
                  : "AUCUN COURS À VENIR"}
              </Text>
            </View>
            <Text style={styles.classMain}>
              {nextLesson
                ? `${nextLesson.subject} : ${nextLesson.title}`
                : "Ton planning est à jour"}
            </Text>
            <View style={styles.batchContainer}>
              {nextLesson?.isSelfDirected ? (
                <BookOpen size={14} color="rgba(255,255,255,0.8)" />
              ) : (
                <GraduationCap size={14} color="rgba(255,255,255,0.8)" />
              )}
              <Text style={styles.batchText}>
                {nextLesson ? `${nextLesson.day} à ${nextLesson.time}` : "—"}
              </Text>
            </View>
            <Pressable
              style={[
                styles.joinButton,
                !nextLesson?.meetingLink &&
                  !nextLesson?.isSelfDirected && { opacity: 0.5 },
              ]}
              onPress={() => {
                if (nextLesson?.isSelfDirected && nextLesson.calendarEventId) {
                  router.push(`/calendar-event/${nextLesson.calendarEventId}`);
                } else if (nextLesson?.meetingLink) {
                  Linking.openURL(nextLesson.meetingLink);
                } else if (nextLesson) {
                  router.push(`/sessions/${nextLesson.id}`);
                }
              }}
            >
              <Text style={styles.joinButtonText}>
                {nextLesson?.isSelfDirected
                  ? "Voir ressources"
                  : nextLesson?.meetingLink
                    ? "Rejoindre"
                    : "Voir détails"}
              </Text>
              <ChevronRight size={16} color={colors.accent} />
            </Pressable>
          </View>
          <View style={styles.todayImageWrapper}>
            <View
              style={[
                styles.todayImage,
                {
                  backgroundColor: (nextLesson?.accent ?? "#6366F1") + "20",
                  justifyContent: "center",
                  alignItems: "center",
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 28,
                  fontWeight: "700",
                  color: nextLesson?.accent ?? "#6366F1",
                }}
              >
                {(nextLesson?.subject ?? "?").charAt(0).toUpperCase()}
              </Text>
            </View>
          </View>
        </AnimatedSection>

        {/* CALENDRIER & MODE */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Mon emploi du temps</Text>
            <View style={styles.weekNav}>
              <Pressable onPress={() => setWeekOffset((o) => o - 1)}>
                <ChevronLeft size={18} color={colors.textSecondary} />
              </Pressable>
              <Text style={styles.weekLabel}>
                {PROGRAMME_SEMAINE[0].date}–{PROGRAMME_SEMAINE[6].date}
              </Text>
              <Pressable onPress={() => setWeekOffset((o) => o + 1)}>
                <ChevronRight size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.toggleContainer}>
              <Pressable
                onPress={() => setViewMode("day")}
                style={[
                  styles.toggleBtn,
                  viewMode === "day" && styles.toggleActive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    viewMode === "day" && styles.toggleTextActive,
                  ]}
                >
                  Jour
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setViewMode("week")}
                style={[
                  styles.toggleBtn,
                  viewMode === "week" && styles.toggleActive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    viewMode === "week" && styles.toggleTextActive,
                  ]}
                >
                  Semaine
                </Text>
              </Pressable>
            </View>
          </View>

          {viewMode === "day" && (
            <ScrollView
              horizontal
              nestedScrollEnabled={true}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.calendarStrip}
            >
              {PROGRAMME_SEMAINE.map((item, index) => {
                const isActive = selectedDay === item.jour;
                return (
                  <Pressable
                    key={index}
                    onPress={() => {
                      setSelectedDay(item.jour);
                      setViewMode("day");
                    }}
                    style={[styles.calCard, isActive && styles.calCardActive]}
                  >
                    <Text
                      style={[styles.calDay, isActive && styles.calTextActive]}
                    >
                      {item.jour}
                    </Text>
                    <Text
                      style={[styles.calDate, isActive && styles.calTextActive]}
                    >
                      {item.date}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* TIMELINE AVEC SÉPARATEURS SEMAINE */}
        <View style={styles.timelineSection}>
          {filteredLessons.length > 0 ? (
            filteredLessons.map((lesson, index) => {
              const isNewDay =
                viewMode === "week" &&
                (index === 0 || filteredLessons[index - 1].day !== lesson.day);
              return (
                <View key={lesson.id}>
                  {isNewDay && (
                    <View style={styles.dayHeader}>
                      <View
                        style={[
                          styles.dayBadge,
                          { backgroundColor: lesson.accent },
                        ]}
                      >
                        <Text style={styles.dayBadgeText}>
                          {
                            PROGRAMME_SEMAINE.find((d) => d.jour === lesson.day)
                              ?.full
                          }
                        </Text>
                      </View>
                    </View>
                  )}
                  <View style={styles.timelineItem}>
                    <View style={styles.timelineLeft}>
                      <Text style={styles.timeLabel}>{lesson.time}</Text>
                      <View style={styles.lineWrapper}>
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: lesson.accent },
                          ]}
                        />
                        <View style={styles.verticalLine} />
                      </View>
                    </View>
                    <Pressable
                      style={styles.lessonCard}
                      onPress={() => {
                        if (lesson.isSelfDirected && lesson.calendarEventId) {
                          router.push(
                            `/calendar-event/${lesson.calendarEventId}`,
                          );
                        } else {
                          router.push(`/sessions/${lesson.id}`);
                        }
                      }}
                    >
                      <View
                        style={[
                          styles.lessonColorBar,
                          { backgroundColor: lesson.accent },
                        ]}
                      />
                      <View style={styles.lessonContent}>
                        <View style={{ flex: 1 }}>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <Text
                              style={[
                                styles.subjectTag,
                                { color: lesson.accent },
                              ]}
                            >
                              {lesson.subject}
                            </Text>
                            {lesson.isSelfDirected && (
                              <View
                                style={[
                                  styles.autonomeBadge,
                                  { backgroundColor: lesson.accent + "22" },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.autonomeBadgeText,
                                    { color: lesson.accent },
                                  ]}
                                >
                                  Autonome
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.lessonTitle}>{lesson.title}</Text>
                          <View style={styles.durationRow}>
                            <Clock size={12} color={colors.textMuted} />
                            <Text style={styles.durationText}>
                              {lesson.duration}
                            </Text>
                          </View>
                        </View>
                        <View
                          style={[
                            styles.lessonThumb,
                            {
                              backgroundColor: lesson.accent + "20",
                              justifyContent: "center",
                              alignItems: "center",
                            },
                          ]}
                        >
                          {lesson.isSelfDirected ? (
                            <BookOpen size={18} color={lesson.accent} />
                          ) : (
                            <Text
                              style={{
                                fontSize: 18,
                                fontWeight: "700",
                                color: lesson.accent,
                              }}
                            >
                              {lesson.subject.charAt(0).toUpperCase()}
                            </Text>
                          )}
                        </View>
                      </View>
                    </Pressable>
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>Rien de prévu</Text>
            </View>
          )}
        </View>

        {/* LEÇONS ASSIGNÉES */}
        {assignedLessons.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Leçons assignées</Text>
            </View>
            {assignedLessons.map((assignment) => {
              const accent = getLessonColor(
                assignment.lesson.title || assignment.id,
              );
              return (
                <View
                  key={assignment.id}
                  style={[
                    styles.lessonCard,
                    { marginLeft: 0, marginBottom: 10 },
                  ]}
                >
                  <View
                    style={[styles.lessonColorBar, { backgroundColor: accent }]}
                  />
                  <View style={styles.lessonContent}>
                    <View style={{ flex: 1 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <BookOpen size={12} color={accent} />
                        <Text style={[styles.subjectTag, { color: accent }]}>
                          Leçon assignée
                        </Text>
                      </View>
                      <Text style={styles.lessonTitle}>
                        {assignment.lesson.title}
                      </Text>
                      {assignment.lesson.description && (
                        <Text style={styles.durationText} numberOfLines={2}>
                          {assignment.lesson.description}
                        </Text>
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* ASSISTANT IA */}
        <View style={styles.coachWrapper}>
          <Pressable
            style={styles.coachCard}
            onPress={() => router.push("/features/ai-coach")}
          >
            <View style={styles.coachIcon}>
              <Brain size={22} color="white" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.coachTitle}>Une question difficile ?</Text>
              <Text style={styles.coachSubtitle}>
                L&apos;assistant Oumi est là pour toi
              </Text>
            </View>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surfaceSecondary },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 24,
      paddingTop: 60,
      paddingBottom: 20,
    },
    welcomeRow: { flexDirection: "row", alignItems: "center" },
    headerLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.accent,
      letterSpacing: 1.5,
      fontWeight: "800",
    },
    userName: {
      fontFamily: FONTS.fredoka,
      fontSize: 22,
      color: colors.textPrimary,
      marginTop: 4,
    },
    scrollBody: { paddingBottom: 100 },

    // Rétablissement du style Today Card
    todayCard: {
      backgroundColor: colors.accent,
      marginHorizontal: 24,
      borderRadius: 28,
      padding: 24,
      marginBottom: 20,
      flexDirection: "row",
      alignItems: "center",
      overflow: "hidden",
    },
    todayContent: { flex: 1.2, zIndex: 2 },
    todayImageWrapper: { flex: 0.8, alignItems: "flex-end" },
    todayImage: { width: 90, height: 90 },
    tagLive: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "rgba(255,255,255,0.2)",
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      alignSelf: "flex-start",
      gap: 6,
      marginBottom: 12,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "#4ADE80",
    },
    liveText: { color: "white", fontSize: 10, fontWeight: "800" },
    classMain: {
      color: "white",
      fontSize: 22,
      fontFamily: FONTS.fredoka,
      marginBottom: 6,
    },
    batchContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 18,
    },
    batchText: { color: "rgba(255,255,255,0.8)", fontSize: 13 },
    joinButton: {
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 14,
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 8,
    },
    joinButtonText: { color: colors.accent, fontSize: 14, fontWeight: "800" },

    sectionContainer: { marginBottom: 20 },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 24,
      marginBottom: 15,
    },
    sectionTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
    },
    weekNav: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    weekLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
      minWidth: 55,
      textAlign: "center",
    },
    toggleContainer: {
      flexDirection: "row",
      backgroundColor: colors.border,
      borderRadius: 10,
      padding: 3,
    },
    toggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    toggleActive: { backgroundColor: colors.surface, elevation: 2 },
    toggleText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    toggleTextActive: { color: colors.accent },

    calendarStrip: { paddingLeft: 24, paddingRight: 24, gap: 10 },
    calCard: {
      width: 55,
      paddingVertical: 15,
      backgroundColor: colors.surface,
      borderRadius: 18,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    calCardActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    calDay: {
      fontSize: 10,
      color: colors.textMuted,
      fontWeight: "700",
      textTransform: "uppercase",
    },
    calDate: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.textPrimary,
      marginTop: 4,
    },
    calTextActive: { color: "white" },

    timelineSection: { paddingHorizontal: 24 },
    dayHeader: { marginTop: 15, marginBottom: 12, alignItems: "flex-start" },
    dayBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10 },
    dayBadgeText: {
      color: "white",
      fontWeight: "800",
      fontSize: 11,
      fontFamily: FONTS.fredoka,
      textTransform: "uppercase",
    },

    timelineItem: { flexDirection: "row" },
    timelineLeft: { width: 55, alignItems: "center" },
    timeLabel: { fontSize: 13, fontWeight: "700", color: colors.textSecondary },
    lineWrapper: { flex: 1, alignItems: "center", marginTop: 8 },
    dot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: colors.surface,
      elevation: 3,
    },
    verticalLine: {
      width: 2,
      flex: 1,
      backgroundColor: colors.border,
      marginVertical: 4,
    },

    lessonCard: {
      flex: 1,
      backgroundColor: colors.surface,
      marginLeft: 10,
      marginBottom: 20,
      borderRadius: 20,
      flexDirection: "row",
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      elevation: 1,
    },
    lessonColorBar: { width: 6 },
    lessonContent: {
      flex: 1,
      padding: 15,
      flexDirection: "row",
      alignItems: "center",
    },
    subjectTag: {
      fontSize: 10,
      fontWeight: "800",
      marginBottom: 4,
      textTransform: "uppercase",
    },
    lessonTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 15,
      color: colors.textPrimary,
    },
    durationRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 4,
    },
    durationText: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: "600",
    },
    lessonThumb: { width: 45, height: 45, borderRadius: 10 },

    emptyState: { padding: 40, alignItems: "center" },
    emptyText: { color: colors.textMuted, fontFamily: FONTS.secondary },

    autonomeBadge: {
      borderRadius: 10,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    autonomeBadgeText: {
      fontSize: 10,
      fontFamily: FONTS.secondary,
      fontWeight: "600" as const,
    },

    coachWrapper: { paddingHorizontal: 24, marginTop: 10, paddingBottom: 40 },
    coachCard: {
      backgroundColor: colors.accent,
      borderRadius: 20,
      padding: 18,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    coachIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: "rgba(255,255,255,0.2)",
      justifyContent: "center",
      alignItems: "center",
    },
    coachTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: "white",
      marginBottom: 2,
    },
    coachSubtitle: { fontSize: 12, color: "rgba(255,255,255,0.8)" },
  });
