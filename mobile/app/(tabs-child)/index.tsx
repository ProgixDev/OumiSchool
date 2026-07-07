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
  CalendarCheck,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { useAppSelector } from "@/store/hooks";
import { AnimatedSection } from "@/components/ui";
import { useSessions } from "@/hooks/api/sessions";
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
  const { data: sessionsData = [], refetch: refetchSessions } = useSessions();
  const { data: calendarEventsData = [], refetch: refetchCalendar } =
    useCalendarEvents();
  const subjectMap = useSubjectMap();

  useFocusEffect(
    React.useCallback(() => {
      refetchSessions();
      refetchCalendar();
    }, [refetchSessions, refetchCalendar]),
  );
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
        const sessionTypeLabel =
          session.mode === "online" ? "Cours en ligne" : "Cours à domicile";
        const title =
          (session as any)?.lesson?.title ?? `${subject} — ${sessionTypeLabel}`;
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
          typeLabel: sessionTypeLabel,
          duration: `${durationMin} min`,
          accent: getLessonColor(seed),
          meetingLink: (session as any).meetingLink ?? null,
          isOnline: session.mode === "online",
          isSelfDirected: false,
          hasLesson: false,
          lessonMaterialsCount: 0,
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
        const hasLesson = !!e.lesson;
        return {
          id: e.id,
          day,
          startDate: start,
          time: start.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          subject: subjectName,
          title: hasLesson ? e.lesson!.title : e.title,
          typeLabel: "Cours individuel",
          duration: `${durationMin} min`,
          accent,
          meetingLink: null,
          isOnline: false,
          isSelfDirected: true,
          hasLesson,
          lessonMaterialsCount: e.lesson?.materials.length ?? 0,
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
        <View style={styles.headerLeft}>
          <View style={styles.welcomeRow}>
            <Text style={styles.headerGreeting}>Salut,</Text>
            <Sparkles
              size={14}
              color={COLORS.primary.DEFAULT}
              style={{ marginLeft: 6 }}
            />
          </View>
          <Text style={styles.userName} numberOfLines={1}>
            {user?.name || "Élève"}
          </Text>
        </View>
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
                    ? nextLesson.hasLesson
                      ? "PROCHAINE LEÇON"
                      : "PROCHAINE SESSION AUTONOME"
                    : "PROCHAIN COURS"
                  : "AUCUN COURS À VENIR"}
              </Text>
            </View>
            <Text style={styles.classMain} numberOfLines={2}>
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
            {nextLesson ? (
              <Pressable
                style={({ pressed }) => [
                  styles.joinButton,
                  pressed && { opacity: 0.85 },
                ]}
                accessibilityRole="button"
                accessibilityLabel={
                  nextLesson.isSelfDirected
                    ? "Voir ressources de la prochaine leçon"
                    : nextLesson.meetingLink
                      ? "Rejoindre le cours"
                      : "Voir détails du prochain cours"
                }
                onPress={() => {
                  if (
                    nextLesson.isSelfDirected &&
                    nextLesson.calendarEventId
                  ) {
                    router.push(
                      `/calendar-event/${nextLesson.calendarEventId}`,
                    );
                  } else if (nextLesson.meetingLink) {
                    Linking.openURL(nextLesson.meetingLink);
                  } else {
                    router.push(`/sessions/${nextLesson.id}`);
                  }
                }}
              >
                <Text style={styles.joinButtonText}>
                  {nextLesson.isSelfDirected
                    ? "Voir ressources"
                    : nextLesson.meetingLink
                      ? "Rejoindre"
                      : "Voir détails"}
                </Text>
                <ChevronRight size={16} color={colors.accent} />
              </Pressable>
            ) : (
              <Text style={styles.emptyHint}>
                Demande à ton parent de planifier une session.
              </Text>
            )}
          </View>
          <View style={styles.todayImageWrapper}>
            <View
              style={[
                styles.todayImage,
                {
                  backgroundColor: nextLesson
                    ? "rgba(255,255,255,0.18)"
                    : "rgba(255,255,255,0.12)",
                },
              ]}
            >
              {nextLesson ? (
                <Text style={styles.todayImageInitial}>
                  {(nextLesson.subject || "?").charAt(0).toUpperCase()}
                </Text>
              ) : (
                <CalendarCheck size={30} color="white" />
              )}
            </View>
          </View>
        </AnimatedSection>

        {/* CALENDRIER & MODE */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>Mon emploi du temps</Text>
            <View style={styles.toggleContainer}>
              <Pressable
                onPress={() => setViewMode("day")}
                accessibilityRole="button"
                accessibilityLabel="Vue par jour"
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
                accessibilityRole="button"
                accessibilityLabel="Vue par semaine"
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
          <View style={styles.weekNavRow}>
            <Pressable
              onPress={() => setWeekOffset((o) => o - 1)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Semaine précédente"
              style={styles.weekNavBtn}
            >
              <ChevronLeft size={18} color={colors.textSecondary} />
            </Pressable>
            <Text style={styles.weekLabel}>
              {PROGRAMME_SEMAINE[0].date} – {PROGRAMME_SEMAINE[6].date}
            </Text>
            <Pressable
              onPress={() => setWeekOffset((o) => o + 1)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Semaine suivante"
              style={styles.weekNavBtn}
            >
              <ChevronRight size={18} color={colors.textSecondary} />
            </Pressable>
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
                const isToday = isSameDate(item.fullDate, new Date());
                return (
                  <Pressable
                    key={index}
                    onPress={() => {
                      setSelectedDay(item.jour);
                      setViewMode("day");
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.full} ${item.date}`}
                    accessibilityState={{ selected: isActive }}
                    style={[
                      styles.calCard,
                      isToday && !isActive && styles.calCardToday,
                      isActive && styles.calCardActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.calDay,
                        isToday && !isActive && styles.calDayToday,
                        isActive && styles.calTextActive,
                      ]}
                    >
                      {item.jour}
                    </Text>
                    <Text
                      style={[styles.calDate, isActive && styles.calTextActive]}
                    >
                      {item.date}
                    </Text>
                    {isToday && !isActive && (
                      <View style={styles.calTodayDot} />
                    )}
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
                        <View style={styles.lessonInfo}>
                          <Text
                            style={[
                              styles.subjectTag,
                              { color: lesson.accent },
                            ]}
                            numberOfLines={1}
                          >
                            {lesson.subject}
                          </Text>
                          <Text style={styles.lessonTitle} numberOfLines={2}>
                            {lesson.title}
                          </Text>
                          <View style={styles.lessonMetaRow}>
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
                                numberOfLines={1}
                              >
                                {lesson.typeLabel}
                              </Text>
                            </View>
                            <View style={styles.durationRow}>
                              <Clock size={12} color={colors.textMuted} />
                              <Text style={styles.durationText}>
                                {lesson.duration}
                              </Text>
                            </View>
                            {lesson.isSelfDirected &&
                            lesson.hasLesson &&
                            lesson.lessonMaterialsCount > 0 ? (
                              <Text style={styles.materialsHint}>
                                · {lesson.lessonMaterialsCount} contenu
                                {lesson.lessonMaterialsCount > 1 ? "s" : ""}
                              </Text>
                            ) : null}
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
              <View style={styles.emptyIconWrap}>
                <CalendarCheck size={26} color={colors.accent} />
              </View>
              <Text style={styles.emptyTitle}>Rien de prévu</Text>
              <Text style={styles.emptyText}>
                Profite de cette pause pour revoir tes leçons.
              </Text>
            </View>
          )}
        </View>

        {/* ASSISTANT IA */}
        <View style={styles.coachWrapper}>
          <Pressable
            style={({ pressed }) => [
              styles.coachCard,
              pressed && styles.coachCardPressed,
            ]}
            onPress={() => router.push("/features/ai-coach")}
            accessibilityRole="button"
            accessibilityLabel="Ouvrir l'assistant Oumi"
          >
            <View style={styles.coachIcon}>
              <Brain size={22} color="white" />
            </View>
            <View style={styles.coachTextWrap}>
              <Text style={styles.coachTitle}>Une question difficile ?</Text>
              <Text style={styles.coachSubtitle} numberOfLines={2}>
                L&apos;assistant Oumi est là pour toi
              </Text>
            </View>
            <ChevronRight size={20} color="rgba(255,255,255,0.85)" />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 24,
      paddingTop: 16,
      paddingBottom: 20,
    },
    headerLeft: {
      flex: 1,
      flexShrink: 1,
      marginRight: 12,
    },
    welcomeRow: { flexDirection: "row", alignItems: "center" },
    headerGreeting: {
      fontFamily: FONTS.secondary,
      fontSize: 16,
      color: colors.textSecondary,
      fontWeight: "400",
    },
    userName: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      fontWeight: "700",
      color: colors.textPrimary,
      marginTop: 2,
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
    todayContent: { flex: 1, zIndex: 2 },
    todayImageWrapper: {
      width: 78,
      alignItems: "flex-end",
      marginLeft: 12,
    },
    todayImage: {
      width: 72,
      height: 72,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
    },
    todayImageInitial: {
      fontFamily: FONTS.fredoka,
      fontSize: 30,
      fontWeight: "700",
      color: "white",
    },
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
    emptyHint: {
      color: "rgba(255,255,255,0.85)",
      fontSize: 13,
      fontStyle: "italic",
      lineHeight: 18,
    },

    sectionContainer: { marginBottom: 20 },
    sectionTitleRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 24,
      marginBottom: 10,
      gap: 12,
    },
    sectionTitle: {
      flex: 1,
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
    },
    weekNavRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 24,
      marginBottom: 12,
    },
    weekNavBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
    },
    weekLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      fontWeight: "700",
      color: colors.textSecondary,
      letterSpacing: 0.3,
    },
    toggleContainer: {
      flexDirection: "row",
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 12,
      padding: 3,
    },
    toggleBtn: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 9,
    },
    toggleActive: {
      backgroundColor: colors.surface,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 3,
      elevation: 2,
    },
    toggleText: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    toggleTextActive: { color: colors.accent },

    calendarStrip: { paddingLeft: 24, paddingRight: 24, gap: 8 },
    calCard: {
      width: 50,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderRadius: 16,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      position: "relative",
    },
    calCardToday: {
      borderColor: colors.accent,
      borderWidth: 1.5,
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
      letterSpacing: 0.5,
    },
    calDayToday: {
      color: colors.accent,
    },
    calDate: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      fontWeight: "800",
      color: colors.textPrimary,
      marginTop: 4,
    },
    calTextActive: { color: "white" },
    calTodayDot: {
      position: "absolute",
      bottom: 6,
      width: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.accent,
    },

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
      marginBottom: 16,
      borderRadius: 18,
      flexDirection: "row",
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 1,
    },
    lessonColorBar: { width: 5 },
    lessonContent: {
      flex: 1,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    lessonInfo: {
      flex: 1,
      minWidth: 0,
    },
    subjectTag: {
      fontFamily: FONTS.secondary,
      fontSize: 10,
      fontWeight: "800",
      marginBottom: 4,
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    lessonTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 8,
    },
    lessonMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },
    durationRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    durationText: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: "600",
    },
    materialsHint: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: "500",
    },
    lessonThumb: { width: 44, height: 44, borderRadius: 12 },

    emptyState: {
      paddingVertical: 32,
      paddingHorizontal: 24,
      alignItems: "center",
      gap: 8,
    },
    emptyIconWrap: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 6,
    },
    emptyTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    emptyText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textMuted,
      textAlign: "center",
    },

    autonomeBadge: {
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    autonomeBadgeText: {
      fontFamily: FONTS.secondary,
      fontSize: 10,
      fontWeight: "700",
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
    coachCardPressed: {
      opacity: 0.85,
      transform: [{ scale: 0.985 }],
    },
    coachIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: "rgba(255,255,255,0.2)",
      justifyContent: "center",
      alignItems: "center",
    },
    coachTextWrap: {
      flex: 1,
    },
    coachTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      fontWeight: "700",
      color: "white",
      marginBottom: 2,
    },
    coachSubtitle: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: "rgba(255,255,255,0.85)",
    },
  });
