import React, { useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BookOpen,
  Calendar,
  Users,
  ChevronRight,
  Clock,
  Link2,
  Video,
} from "lucide-react-native";

import { useMySessions, useMyStudents } from "@/hooks/api/tutors";
import { useAppSelector } from "@/store/hooks";
import { resolveSubjectDisplayName } from "@/utils/sessionDisplay";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

const STUDENT_IMAGES = [
  "https://cdn-icons-png.flaticon.com/512/4140/4140048.png",
  "https://cdn-icons-png.flaticon.com/512/4140/4140049.png",
  "https://cdn-icons-png.flaticon.com/512/4140/4140050.png",
  "https://cdn-icons-png.flaticon.com/512/4140/4140051.png",
];

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asDisplayString(value: unknown): string | null {
  if (typeof value === "string") return asNonEmptyString(value);
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function looksLikeStudentIdentifier(value: string, studentId?: string | null) {
  const normalized = value.trim();
  if (!normalized) return true;
  if (studentId && normalized === studentId) return true;
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      normalized,
    )
  ) {
    return true;
  }
  if (/^[a-f0-9]{24}$/i.test(normalized)) return true;
  if (/^(child|student|user)[_-]?[0-9a-z-]+$/i.test(normalized)) return true;
  if (normalized.length > 20 && !/\s/.test(normalized)) return true;
  return false;
}

function resolveStudentDisplayName(item: any, studentId: string): string {
  const userFirstName = asNonEmptyString(item?.child?.user?.firstName);
  const userLastName = asNonEmptyString(item?.child?.user?.lastName);
  const composedUserName = [userFirstName ?? "", userLastName ?? ""]
    .join(" ")
    .trim();
  const emailPrefix = asNonEmptyString(item?.child?.user?.email)?.split("@")[0];
  const candidates = [
    asNonEmptyString(composedUserName),
    asNonEmptyString(item?.child?.fullName),
    asNonEmptyString(item?.child?.name),
    asNonEmptyString(item?.childName),
    asNonEmptyString(item?.studentName),
    asNonEmptyString(emailPrefix),
    asNonEmptyString(item?.name),
  ].filter((value): value is string => Boolean(value));

  const valid = candidates.find(
    (candidate) =>
      !looksLikeStudentIdentifier(candidate, studentId) &&
      !candidate.includes("@"),
  );
  return valid ?? "Élève";
}

function resolveStudentGrade(item: any, studentId: string): string {
  const candidates = [
    asDisplayString(item?.child?.grade),
    asDisplayString(item?.child?.level),
    asDisplayString(item?.grade),
    asDisplayString(item?.gradeLevel),
    asDisplayString(item?.classLevel),
    asDisplayString(item?.className),
  ].filter((value): value is string => Boolean(value));

  const valid = candidates.find(
    (candidate) => !looksLikeStudentIdentifier(candidate, studentId),
  );
  return valid ?? "—";
}

function subjectColor(subject: string): string {
  const key = subject.toLowerCase();
  if (key.includes("math")) return "#3B82F6";
  if (key.includes("fr")) return "#EF4444";
  if (key.includes("science")) return "#10B981";
  if (key.includes("english")) return "#06B6D4";
  return "#6366F1";
}

type Session = {
  id: string;
  studentId: string;
  student: string;
  time: string;
  duration: string;
  subject: string;
  color: string;
  date: Date;
};

const DAYS_OF_WEEK = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export default function TutorDashboardScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const user = useAppSelector((state) => state.auth.user);
  const userName = user?.name || "Tuteur";
  const { data: myStudentsData = [] } = useMyStudents();
  const { data: mySessionsData = [] } = useMySessions();

  const [viewMode, setViewMode] = useState<"week" | "month">("week");

  const students = useMemo(
    () =>
      (Array.isArray(myStudentsData) ? myStudentsData : []).map(
        (item: any, index: number) => {
          const childId =
            asNonEmptyString(item?.child?.id) ??
            asNonEmptyString(item?.childId) ??
            `student-${index}`;
          const subject = resolveSubjectDisplayName(item, "Matière");
          return {
            id: childId,
            name: resolveStudentDisplayName(item, childId),
            grade: resolveStudentGrade(item, childId),
            subject,
            subjectColor: subjectColor(subject),
            image:
              item?.child?.avatar ??
              STUDENT_IMAGES[index % STUDENT_IMAGES.length],
          };
        },
      ),
    [myStudentsData],
  );

  const sessions = useMemo(() => {
    return (Array.isArray(mySessionsData) ? mySessionsData : [])
      .map((session: any) => {
        const start = new Date(session?.startTime ?? Date.now());
        const end = new Date(session?.endTime ?? Date.now());
        const durationMinutes = Math.max(
          30,
          Math.round((end.getTime() - start.getTime()) / 60000),
        );
        const studentId =
          asNonEmptyString(session?.child?.id) ??
          asNonEmptyString(session?.childId) ??
          "";
        const studentName =
          students.find((s) => s.id === studentId)?.name ??
          resolveStudentDisplayName(session, studentId);
        const subject = resolveSubjectDisplayName(session, "Cours");
        return {
          id: asNonEmptyString(session?.id) ?? `session-${Math.random()}`,
          studentId,
          student: studentName,
          time: `${String(start.getHours()).padStart(2, "0")}:${String(
            start.getMinutes(),
          ).padStart(2, "0")}`,
          duration: `${durationMinutes}min`,
          subject,
          color: subjectColor(subject),
          date: start,
        };
      })
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [mySessionsData, students]);

  // Scheduled online sessions that still need a meeting link
  const needsLinkSessions = useMemo(() => {
    const rows = Array.isArray(mySessionsData) ? mySessionsData : [];
    return rows.filter(
      (s: any) =>
        s.status === "SCHEDULED" && s.mode === "online" && !s.meetingLink,
    );
  }, [mySessionsData]);

  const todaySessionsCount = useMemo(() => {
    const today = new Date();
    return sessions.filter((s) => {
      return (
        s.date.getFullYear() === today.getFullYear() &&
        s.date.getMonth() === today.getMonth() &&
        s.date.getDate() === today.getDate()
      );
    }).length;
  }, [sessions]);

  const weekSessions = useMemo(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7));
    monday.setHours(0, 0, 0, 0);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    return sessions.filter((s) => s.date >= monday && s.date <= sunday);
  }, [sessions]);

  const monthSessions = useMemo(() => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    return sessions.filter((s) => s.date >= firstDay && s.date <= lastDay);
  }, [sessions]);

  const displaySessions = viewMode === "week" ? weekSessions : monthSessions;

  const getSessionsForDay = useCallback(
    (dayIndex: number): Session[] => {
      const targetDate = new Date();
      const currentDay = targetDate.getDay();
      const diff = dayIndex - ((currentDay + 6) % 7);
      targetDate.setDate(targetDate.getDate() + diff);
      targetDate.setHours(0, 0, 0, 0);

      const nextDate = new Date(targetDate);
      nextDate.setDate(targetDate.getDate() + 1);

      return displaySessions.filter(
        (s) => s.date >= targetDate && s.date < nextDate,
      );
    },
    [displaySessions],
  );

  const getWeekDates = useCallback(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7));
    monday.setHours(0, 0, 0, 0);

    const dates = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      dates.push(date);
    }
    return dates;
  }, []);

  const weekDates = getWeekDates();
  const today = new Date();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerLabel}>MON ESPACE</Text>
            <View style={styles.headerNameRow}>
              <Text style={styles.headerGreeting}>Bonjour, </Text>
              <Text style={styles.headerName}>{userName}</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: colors.accentLight }]}>
              <Calendar size={20} color={colors.accent} />
            </View>
            <View style={styles.statContent}>
              <Text style={styles.statValue}>
                {viewMode === "week"
                  ? weekSessions.length
                  : monthSessions.length}
              </Text>
              <Text style={styles.statLabel}>
                {viewMode === "week" ? "Cette semaine" : "Ce mois"}
              </Text>
            </View>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: "#F0FDF4" }]}>
              <Clock size={20} color="#10B981" />
            </View>
            <View style={styles.statContent}>
              <Text style={styles.statValue}>{todaySessionsCount}</Text>
              <Text style={styles.statLabel}>Aujourd{"'"}hui</Text>
            </View>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: "#FEF3C7" }]}>
              <Users size={20} color="#F59E0B" />
            </View>
            <View style={styles.statContent}>
              <Text style={styles.statValue}>{students.length}</Text>
              <Text style={styles.statLabel}>Élèves</Text>
            </View>
          </View>
        </View>

        {/* Sessions needing a meeting link */}
        {needsLinkSessions.length > 0 && (
          <View style={styles.needsLinkSection}>
            <View style={styles.needsLinkHeader}>
              <Link2 size={16} color="#F59E0B" />
              <Text style={styles.needsLinkTitle}>Lien de réunion requis</Text>
              <View style={styles.needsLinkBadge}>
                <Text style={styles.needsLinkBadgeText}>
                  {needsLinkSessions.length}
                </Text>
              </View>
            </View>
            {needsLinkSessions.map((s: any) => {
              const start = new Date(s.startTime);
              const childName =
                s.child?.name ??
                s.child?.user?.firstName ??
                "Élève";
              const dateLabel = start.toLocaleDateString("fr-FR", {
                weekday: "short",
                day: "numeric",
                month: "short",
              });
              const timeLabel = start.toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              });
              return (
                <TouchableOpacity
                  key={s.id}
                  style={styles.needsLinkCard}
                  activeOpacity={0.7}
                  onPress={() => router.push(`/sessions/${s.id}`)}
                >
                  <View style={styles.needsLinkIcon}>
                    <Video size={18} color="#F59E0B" />
                  </View>
                  <View style={styles.needsLinkInfo}>
                    <Text style={styles.needsLinkStudent} numberOfLines={1}>
                      {childName}
                    </Text>
                    <Text style={styles.needsLinkMeta}>
                      {dateLabel} à {timeLabel}
                    </Text>
                  </View>
                  <View style={styles.needsLinkBtn}>
                    <Text style={styles.needsLinkBtnText}>Ajouter</Text>
                    <ChevronRight size={14} color="#fff" />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Mon Planning</Text>
            <View style={styles.viewToggle}>
              <TouchableOpacity
                style={[
                  styles.viewToggleBtn,
                  viewMode === "week" && styles.viewToggleBtnActive,
                ]}
                onPress={() => setViewMode("week")}
              >
                <Text
                  style={[
                    styles.viewToggleText,
                    viewMode === "week" && styles.viewToggleTextActive,
                  ]}
                >
                  Semaine
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.viewToggleBtn,
                  viewMode === "month" && styles.viewToggleBtnActive,
                ]}
                onPress={() => setViewMode("month")}
              >
                <Text
                  style={[
                    styles.viewToggleText,
                    viewMode === "month" && styles.viewToggleTextActive,
                  ]}
                >
                  Mois
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {viewMode === "week" && (
            <View style={styles.weekGrid}>
              {DAYS_OF_WEEK.map((day, index) => {
                const date = weekDates[index];
                const isToday =
                  date.getDate() === today.getDate() &&
                  date.getMonth() === today.getMonth();
                const daySessions = getSessionsForDay(index);
                const hasSessions = daySessions.length > 0;

                return (
                  <View
                    key={day}
                    style={[styles.dayColumn, isToday && styles.dayColumnToday]}
                  >
                    <Text
                      style={[styles.dayLabel, isToday && styles.dayLabelToday]}
                    >
                      {day}
                    </Text>
                    <Text
                      style={[styles.dayDate, isToday && styles.dayDateToday]}
                    >
                      {date.getDate()}
                    </Text>
                    {hasSessions && (
                      <View style={styles.sessionDots}>
                        {daySessions.slice(0, 3).map((s, i) => (
                          <View
                            key={i}
                            style={[
                              styles.sessionDot,
                              { backgroundColor: s.color },
                            ]}
                          />
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {displaySessions.length === 0 ? (
            <View style={styles.emptyState}>
              <Calendar size={48} color={colors.border} />
              <Text style={styles.emptyTitle}>Aucune session prévue</Text>
              <Text style={styles.emptySubtitle}>
                Vos sessions apparaissent ici une fois planifiées
              </Text>
            </View>
          ) : (
            <View style={styles.sessionsList}>
              {displaySessions.slice(0, 8).map((session) => (
                <View
                  key={session.id}
                  style={[
                    styles.sessionCard,
                    { borderLeftColor: session.color },
                  ]}
                >
                  <View style={styles.sessionTime}>
                    <Text style={styles.sessionTimeText}>{session.time}</Text>
                    <Text style={styles.sessionDuration}>
                      {session.duration}
                    </Text>
                  </View>
                  <View style={styles.sessionInfo}>
                    <Text style={styles.sessionStudent}>{session.student}</Text>
                    <View
                      style={[
                        styles.sessionSubjectBadge,
                        { backgroundColor: session.color + "15" },
                      ]}
                    >
                      <Text
                        style={[
                          styles.sessionSubjectText,
                          { color: session.color },
                        ]}
                      >
                        {session.subject}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.sessionAvatar}>
                    <Image
                      source={{
                        uri:
                          students.find((s) => s.id === session.studentId)
                            ?.image ?? STUDENT_IMAGES[0],
                      }}
                      style={styles.avatarImg}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mes Élèves</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.studentsScroll}
          >
            {students.map((student) => (
              <View key={student.id} style={styles.studentCard}>
                <Image
                  source={{ uri: student.image }}
                  style={styles.studentAvatar}
                />
                <Text style={styles.studentName} numberOfLines={1}>
                  {student.name}
                </Text>
                <Text style={styles.studentGrade}>{student.grade}</Text>
                <View
                  style={[
                    styles.studentSubjectBadge,
                    { backgroundColor: student.subjectColor + "15" },
                  ]}
                >
                  <Text
                    style={[
                      styles.studentSubjectText,
                      { color: student.subjectColor },
                    ]}
                  >
                    {student.subject}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>

        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickActionCard}
            onPress={() => router.push("/resources")}
          >
            <View
              style={[styles.quickActionIcon, { backgroundColor: "#8B5CF6" }]}
            >
              <BookOpen size={22} color="white" />
            </View>
            <View style={styles.quickActionContent}>
              <Text style={styles.quickActionTitle}>Ressources</Text>
              <Text style={styles.quickActionSub}>Gérer mes fichiers</Text>
            </View>
            <ChevronRight size={20} color={colors.divider} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionCard}
            onPress={() => router.push("/tutor/profile/availability")}
          >
            <View
              style={[styles.quickActionIcon, { backgroundColor: "#F59E0B" }]}
            >
              <Users size={22} color="white" />
            </View>
            <View style={styles.quickActionContent}>
              <Text style={styles.quickActionTitle}>Élèves</Text>
              <Text style={styles.quickActionSub}>Voir mes élèves</Text>
            </View>
            <ChevronRight size={20} color={colors.divider} />
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
    },
    scrollContent: {
      paddingBottom: 140,
    },
    header: {
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 20,
    },
    headerLeft: {},
    headerLabel: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.accent,
      letterSpacing: 2,
      marginBottom: 4,
    },
    headerNameRow: {
      flexDirection: "row",
      alignItems: "baseline",
      flexWrap: "wrap",
    },
    headerGreeting: { fontSize: 26, fontWeight: "300", color: colors.textSecondary },
    headerName: { fontSize: 26, fontWeight: "800", color: colors.textPrimary },

    statsRow: {
      flexDirection: "row",
      paddingHorizontal: 20,
      gap: 10,
      marginBottom: 24,
    },
    statCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    statIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 10,
    },
    statContent: {},
    statValue: { fontSize: 18, fontWeight: "bold", color: colors.textPrimary },
    statLabel: { fontSize: 10, color: colors.textSecondary },

    section: {
      paddingHorizontal: 24,
      marginBottom: 24,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: "bold",
      color: colors.textPrimary,
    },
    viewToggle: {
      flexDirection: "row",
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 10,
      padding: 4,
    },
    viewToggleBtn: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 8,
    },
    viewToggleBtnActive: {
      backgroundColor: colors.surface,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 2,
    },
    viewToggleText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    viewToggleTextActive: {
      color: colors.textPrimary,
    },

    weekGrid: {
      flexDirection: "row",
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 12,
      marginBottom: 16,
    },
    dayColumn: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 8,
      borderRadius: 12,
    },
    dayColumnToday: {
      backgroundColor: colors.accentLight,
    },
    dayLabel: {
      fontSize: 10,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 4,
    },
    dayLabelToday: {
      color: colors.accent,
    },
    dayDate: {
      fontSize: 16,
      fontWeight: "bold",
      color: colors.textPrimary,
    },
    dayDateToday: {
      color: colors.accent,
    },
    sessionDots: {
      flexDirection: "row",
      gap: 3,
      marginTop: 6,
    },
    sessionDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },

    sessionsList: {
      gap: 10,
    },
    sessionCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      borderLeftWidth: 4,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    sessionTime: {
      marginRight: 14,
      alignItems: "center",
    },
    sessionTimeText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    sessionDuration: {
      fontSize: 11,
      color: colors.textSecondary,
    },
    sessionInfo: {
      flex: 1,
    },
    sessionStudent: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 4,
    },
    sessionSubjectBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      alignSelf: "flex-start",
    },
    sessionSubjectText: {
      fontSize: 11,
      fontWeight: "600",
    },
    sessionAvatar: {
      marginLeft: 10,
    },
    avatarImg: {
      width: 40,
      height: 40,
      borderRadius: 20,
    },

    emptyState: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 40,
      alignItems: "center",
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.textSecondary,
      marginTop: 16,
    },
    emptySubtitle: {
      fontSize: 13,
      color: colors.textMuted,
      marginTop: 4,
      textAlign: "center",
    },

    studentsScroll: {
      marginHorizontal: -24,
      paddingHorizontal: 24,
    },
    studentCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      alignItems: "center",
      marginRight: 12,
      width: 110,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    studentAvatar: {
      width: 50,
      height: 50,
      borderRadius: 25,
      marginBottom: 10,
    },
    studentName: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textPrimary,
      textAlign: "center",
    },
    studentGrade: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    studentSubjectBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      marginTop: 8,
    },
    studentSubjectText: {
      fontSize: 10,
      fontWeight: "600",
    },

    quickActions: {
      paddingHorizontal: 24,
      gap: 12,
    },
    quickActionCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    quickActionIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 14,
    },
    quickActionContent: {
      flex: 1,
    },
    quickActionTitle: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    quickActionSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },

    // Needs meeting link section
    needsLinkSection: {
      marginHorizontal: 24,
      marginBottom: 20,
    },
    needsLinkHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 12,
    },
    needsLinkTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
      flex: 1,
    },
    needsLinkBadge: {
      backgroundColor: "#F59E0B",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
    },
    needsLinkBadgeText: {
      fontSize: 11,
      fontWeight: "700",
      color: "#fff",
    },
    needsLinkCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
      padding: 12,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: "#F59E0B30",
    },
    needsLinkIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: "#F59E0B20",
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    needsLinkInfo: {
      flex: 1,
    },
    needsLinkStudent: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    needsLinkMeta: {
      fontSize: 12,
      color: colors.textMuted,
    },
    needsLinkBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#F59E0B",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
    },
    needsLinkBtnText: {
      fontSize: 13,
      fontWeight: "600",
      color: "#fff",
    },
  });
