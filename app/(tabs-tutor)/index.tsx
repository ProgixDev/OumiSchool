import React, { useMemo, useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Calendar,
  Users,
  ChevronRight,
  Clock,
  Link2,
  Video,
  Sparkles,
  Plus,
  MessageSquare,
  Bell,
  BookOpen,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";

import { useMySessions, useMyStudents } from "@/hooks/api/tutors";
import { useUnreadCount } from "@/hooks/api/messaging";
import { useNotifications } from "@/hooks/api/notifications";
import { useAppSelector } from "@/store/hooks";
import { THEME } from "@/config/theme";
import { resolveSubjectDisplayName } from "@/utils/sessionDisplay";
import { resolveAvatarUrl } from "@/hooks/api/auth";
import { useTheme } from "@/hooks/use-theme";
import { FONTS } from "@/config/fonts";
import type { ThemeColors } from "@/constants/theme";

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
const ACTIVE_STATUSES = new Set([
  "REQUESTED",
  "ACCEPTED",
  "PENDING_PAYMENT",
  "SCHEDULED",
]);

export default function TutorDashboardScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const user = useAppSelector((state) => state.auth.user);
  const userName = user?.name || "Tuteur";
  const { data: myStudentsData = [] } = useMyStudents();
  const { data: mySessionsData = [], refetch: refetchSessions } =
    useMySessions();

  const todayIndex = useMemo(() => (new Date().getDay() + 6) % 7, []);
  const [selectedDayIndex, setSelectedDayIndex] =
    useState<number>(todayIndex);

  useFocusEffect(
    useCallback(() => {
      refetchSessions();
    }, [refetchSessions]),
  );
  const { data: notificationsData = [] } = useNotifications();
  const { data: unreadMsgData } = useUnreadCount();
  const unreadMsgCount = (unreadMsgData as any)?.unreadCount ?? 0;
  const unreadNotifCount = (
    Array.isArray(notificationsData) ? notificationsData : []
  ).filter((n: any) => !n.readAt).length;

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
            image: resolveAvatarUrl(item?.child?.avatarUrl) ?? null,
          };
        },
      ),
    [myStudentsData],
  );

  const sessions = useMemo(() => {
    return (Array.isArray(mySessionsData) ? mySessionsData : [])
      .filter((session: any) => ACTIVE_STATUSES.has(session?.status))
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

  const getSessionsForDay = useCallback(
    (dayIndex: number): Session[] => {
      const targetDate = new Date();
      const currentDay = targetDate.getDay();
      const diff = dayIndex - ((currentDay + 6) % 7);
      targetDate.setDate(targetDate.getDate() + diff);
      targetDate.setHours(0, 0, 0, 0);

      const nextDate = new Date(targetDate);
      nextDate.setDate(targetDate.getDate() + 1);

      return weekSessions.filter(
        (s) => s.date >= targetDate && s.date < nextDate,
      );
    },
    [weekSessions],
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
            <Text style={styles.headerGreeting}>Bonjour,</Text>
            <Text style={styles.headerName} numberOfLines={1}>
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

        <View style={styles.statsWrap}>
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: "#FEF3C7" }]}>
                <Users size={20} color="#F59E0B" />
              </View>
              <View style={styles.statContent}>
                <Text
                  style={styles.statValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {students.length}
                </Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  Élèves
                </Text>
              </View>
            </View>
            <View style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: "#F0FDF4" }]}>
                <Clock size={20} color="#10B981" />
              </View>
              <View style={styles.statContent}>
                <Text
                  style={styles.statValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {todaySessionsCount}
                </Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  Aujourd{"'"}hui
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.statCardFull}>
            <View
              style={[styles.statIcon, { backgroundColor: colors.accentLight }]}
            >
              <Calendar size={20} color={colors.accent} />
            </View>
            <View style={styles.statContent}>
              <Text
                style={styles.statValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {weekSessions.length}
              </Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Cette semaine
              </Text>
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
                s.child?.name ?? s.child?.user?.firstName ?? "Élève";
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
          </View>

          <View style={styles.weekGrid}>
            {DAYS_OF_WEEK.map((day, index) => {
              const date = weekDates[index];
              const isToday =
                date.getDate() === today.getDate() &&
                date.getMonth() === today.getMonth();
              const isSelected = selectedDayIndex === index;
              const daySessions = getSessionsForDay(index);
              const hasSessions = daySessions.length > 0;

              return (
                <TouchableOpacity
                  key={day}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setSelectedDayIndex(index);
                  }}
                  activeOpacity={0.7}
                  style={[
                    styles.dayColumn,
                    isToday && styles.dayColumnToday,
                    isSelected && styles.dayColumnSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayLabel,
                      isToday && styles.dayLabelToday,
                      isSelected && styles.dayLabelSelected,
                    ]}
                  >
                    {day}
                  </Text>
                  <Text
                    style={[
                      styles.dayDate,
                      isToday && styles.dayDateToday,
                      isSelected && styles.dayDateSelected,
                    ]}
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
                </TouchableOpacity>
              );
            })}
          </View>

          {(() => {
            const selectedDaySessions = getSessionsForDay(selectedDayIndex);
            if (selectedDaySessions.length === 0) {
              return (
                <View style={styles.emptyState}>
                  <Calendar size={48} color={colors.border} />
                  <Text style={styles.emptyTitle}>Aucune session ce jour</Text>
                  <Text style={styles.emptySubtitle}>
                    Choisissez un autre jour ou planifiez une session
                  </Text>
                </View>
              );
            }
            return (
              <View style={styles.sessionsList}>
                {selectedDaySessions.map((session) => (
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
                    {students.find((s) => s.id === session.studentId)?.image ? (
                      <Image
                        source={{
                          uri: students.find((s) => s.id === session.studentId)!
                            .image!,
                        }}
                        style={styles.avatarImg}
                      />
                    ) : (
                      <View
                        style={[
                          styles.avatarImg,
                          styles.avatarInitialCircle,
                          { backgroundColor: session.color + "20" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.avatarInitialText,
                            { color: session.color },
                          ]}
                        >
                          {session.student.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              ))}
            </View>
            );
          })()}
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.coachCard}
            onPress={() => router.push("/features/ai-coach")}
            activeOpacity={0.8}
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
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionCard}
            onPress={() =>
              router.push("/(tabs-tutor)/resources?openModal=true")
            }
          >
            <View
              style={[styles.quickActionIcon, { backgroundColor: "#8B5CF6" }]}
            >
              <Plus size={22} color="white" />
            </View>
            <View style={styles.quickActionContent}>
              <Text style={styles.quickActionTitle}>Nouvelle Ressource</Text>
              <Text style={styles.quickActionSub}>Ajouter un fichier</Text>
            </View>
            <ChevronRight size={20} color={colors.divider} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionCard}
            onPress={() => router.push("/tutor/lessons")}
          >
            <View
              style={[styles.quickActionIcon, { backgroundColor: "#0EA5E9" }]}
            >
              <BookOpen size={22} color="white" />
            </View>
            <View style={styles.quickActionContent}>
              <Text style={styles.quickActionTitle}>Mes leçons</Text>
              <Text style={styles.quickActionSub}>
                Créer et gérer vos leçons
              </Text>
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
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    headerLeft: {
      flex: 1,
      flexShrink: 1,
      marginRight: 12,
    },
    headerActions: {
      flexDirection: "row",
      gap: 10,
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
    headerGreeting: {
      fontSize: 18,
      fontWeight: "400",
      color: colors.textSecondary,
      marginBottom: 2,
    },
    headerName: {
      fontSize: 26,
      fontWeight: "800",
      color: colors.textPrimary,
    },

    statsWrap: {
      paddingHorizontal: 20,
      gap: 10,
      marginBottom: 24,
    },
    statsRow: {
      flexDirection: "row",
      gap: 10,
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
    statCardFull: {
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
    statContent: {
      flex: 1,
    },
    statValue: { fontSize: 20, fontWeight: "bold", color: colors.textPrimary },
    statLabel: { fontSize: 12, color: colors.textSecondary },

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
    dayColumnSelected: {
      backgroundColor: colors.accent,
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
    dayLabelSelected: {
      color: "#fff",
    },
    dayDate: {
      fontSize: 16,
      fontWeight: "bold",
      color: colors.textPrimary,
    },
    dayDateToday: {
      color: colors.accent,
    },
    dayDateSelected: {
      color: "#fff",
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
    avatarInitialCircle: {
      justifyContent: "center",
      alignItems: "center",
    },
    avatarInitialText: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      fontWeight: "600",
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

    quickActions: {
      paddingHorizontal: 24,
      gap: 12,
    },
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
    coachText: {
      flex: 1,
    },
    coachTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: "white",
      marginBottom: 2,
    },
    coachSubtitle: {
      fontSize: 13,
      color: "rgba(255,255,255,0.8)",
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
