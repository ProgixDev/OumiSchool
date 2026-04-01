import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Video,
  MapPin,
  CalendarDays,
  X,
  Users,
  Plus,
  User,
  BookOpen,
} from "lucide-react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { FONTS } from "@/config/fonts";
import { useChild } from "@/hooks/api/parent";
import { useSessions } from "@/hooks/api/sessions";
import { useCalendarEvents } from "@/hooks/api/calendar";
import type { CalendarEvent } from "@/hooks/api/calendar/api";
import { useSubjectMap } from "@/hooks/api/subjects";
import { useAppSelector } from "@/store/hooks";
import {
  resolveSubjectDisplayName,
  resolveTutorDisplayName,
} from "@/utils/sessionDisplay";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import CreateSelfDirectedSessionSheet from "@/components/CreateSelfDirectedSessionSheet";

interface Session {
  id: string;
  tutorName: string | null;
  tutorAvatar: string | null;
  subject: string;
  subjectColor: string;
  time: string;
  duration: number;
  mode: "online" | "inPerson" | null;
  startAt: Date;
  location?: string;
  isSelfDirected?: boolean;
  calendarEvent?: CalendarEvent;
}

interface DaySchedule {
  date: Date;
  dayName: string;
  dayNumber: number;
  sessions: Session[];
}

import { colorForSubject } from "@/utils/subjectColor";

const getDayName = (date: Date): string => {
  const days = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
  return days[date.getDay()];
};

const getFullDayName = (date: Date): string => {
  const days = [
    "Dimanche",
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
  ];
  return days[date.getDay()];
};

const getMonthName = (date: Date): string => {
  const months = [
    "Janvier",
    "Février",
    "Mars",
    "Avril",
    "Mai",
    "Juin",
    "Juillet",
    "Août",
    "Septembre",
    "Octobre",
    "Novembre",
    "Décembre",
  ];
  return months[date.getMonth()];
};

const isSameDate = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const getWeekDates = (
  currentDate: Date,
  allSessions: Session[],
): DaySchedule[] => {
  const week: DaySchedule[] = [];
  const startOfWeek = new Date(currentDate);
  const day = startOfWeek.getDay();
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
  startOfWeek.setDate(diff);

  for (let i = 0; i < 7; i++) {
    const date = new Date(startOfWeek);
    date.setDate(startOfWeek.getDate() + i);

    const sessions = allSessions.filter((session) =>
      isSameDate(session.startAt, date),
    );

    week.push({
      date,
      dayName: getDayName(date),
      dayNumber: date.getDate(),
      sessions,
    });
  }
  return week;
};

export default function ChildScheduleScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams();
  const childId = params.id as string;
  const { data: sessionsData = [] } = useSessions();
  const { data: apiChild, isLoading: isChildLoading } = useChild(childId);
  const { data: calendarEventsData = [] } = useCalendarEvents({ childId });
  const subjectMap = useSubjectMap();

  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const [editEvent, setEditEvent] = useState<CalendarEvent | undefined>();

  const localChild = useAppSelector((state) =>
    state.children.children.find((c) => c.id === childId),
  );
  const child = localChild
    ? localChild
    : apiChild
      ? {
          id: apiChild.id,
          name: apiChild.name,
          dateOfBirth:
            apiChild.dateOfBirth ?? new Date().toISOString().split("T")[0],
          grade: apiChild.grade,
          color: "#6366F1",
        }
      : undefined;

  const childColor = child?.color || "#6366F1";

  const styles = useMemo(() => createStyles(colors), [colors]);

  const liveSessions: Session[] = useMemo(() => {
    const tutorSessions: Session[] = sessionsData
      .filter(
        (session: any) =>
          !childId ||
          session?.childId === childId ||
          session?.child?.id === childId,
      )
      .map((session) => {
        const start = new Date(session.startTime);
        const end = new Date(session.endTime);
        const duration = Math.max(
          30,
          Math.round((end.getTime() - start.getTime()) / 60000),
        );
        const subject = resolveSubjectDisplayName(
          session as unknown as Record<string, unknown>,
          "Cours",
        );
        const tutorName = resolveTutorDisplayName(
          session as unknown as Record<string, unknown>,
          "Tuteur",
        );
        return {
          id: session.id,
          tutorName,
          tutorAvatar: null as string | null,
          subject,
          subjectColor: colorForSubject(subject),
          time: `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`,
          duration,
          mode: session.mode === "presential" ? "inPerson" : "online",
          startAt: start,
        };
      });

    const selfDirectedSessions: Session[] = calendarEventsData
      .filter((e) => e.type === "self_directed")
      .map((e) => {
        const start = new Date(e.startTime);
        const end = e.endTime ? new Date(e.endTime) : null;
        const duration = end
          ? Math.round((end.getTime() - start.getTime()) / 60000)
          : 60;
        const subjectColor = e.subjectId
          ? (subjectMap.get(e.subjectId)?.color ?? "#6366F1")
          : "#6366F1";
        return {
          id: e.id,
          tutorName: null,
          tutorAvatar: null,
          subject: e.title,
          subjectColor,
          time: `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`,
          duration,
          mode: null,
          startAt: start,
          isSelfDirected: true,
          calendarEvent: e,
        };
      });

    return [...tutorSessions, ...selfDirectedSessions];
  }, [childId, sessionsData, calendarEventsData, subjectMap]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<"week" | "month">("week");
  const [selectedDay, setSelectedDay] = useState<DaySchedule | null>(null);

  const weekDates = useMemo(
    () => getWeekDates(currentDate, liveSessions),
    [currentDate, liveSessions],
  );

  const goToPreviousWeek = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(currentDate.getDate() - 7);
    setCurrentDate(newDate);
  };

  const goToNextWeek = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(currentDate.getDate() + 7);
    setCurrentDate(newDate);
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
  };

  const isToday = (date: Date): boolean => {
    const today = new Date();
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  };

  const totalSessions = weekDates.reduce(
    (acc, day) => acc + day.sessions.length,
    0,
  );
  const totalTutors = useMemo(
    () =>
      new Set(
        weekDates
          .flatMap((day) => day.sessions)
          .filter((s) => !s.isSelfDirected && s.tutorName)
          .map((s) => s.tutorName),
      ).size,
    [weekDates],
  );
  const monthDates = useMemo((): DaySchedule[] => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const dates: DaySchedule[] = [];

    const startDay = firstDay.getDay();
    const startOffset = startDay === 0 ? 6 : startDay - 1;

    for (let i = 0; i < startOffset; i++) {
      const date = new Date(year, month, 1 - (startOffset - i));
      dates.push({
        date,
        dayName: getDayName(date),
        dayNumber: date.getDate(),
        sessions: [],
      });
    }

    for (let day = 1; day <= lastDay.getDate(); day++) {
      const date = new Date(year, month, day);
      const sessions = liveSessions.filter((session) => {
        return isSameDate(session.startAt, date);
      });
      dates.push({
        date,
        dayName: getDayName(date),
        dayNumber: date.getDate(),
        sessions,
      });
    }

    return dates;
  }, [currentDate, liveSessions]);

  const goToPreviousMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(currentDate.getMonth() - 1);
    setCurrentDate(newDate);
  };

  const goToNextMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(currentDate.getMonth() + 1);
    setCurrentDate(newDate);
  };

  if (!child) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>
            {isChildLoading ? "Chargement..." : "Enfant non trouvé"}
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Retour</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Planning</Text>
          <Text style={styles.headerSubtitle}>{child.name}</Text>
        </View>
        <TouchableOpacity
          style={[
            styles.viewModeButton,
            { backgroundColor: childColor + "15" },
          ]}
          onPress={() => setViewMode(viewMode === "week" ? "month" : "week")}
        >
          {viewMode === "week" ? (
            <CalendarDays size={18} color={childColor} />
          ) : (
            <Calendar size={18} color={childColor} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Navigation */}
        <View style={styles.navigation}>
          <TouchableOpacity
            style={styles.navButton}
            onPress={viewMode === "week" ? goToPreviousWeek : goToPreviousMonth}
          >
            <ChevronLeft size={18} color={childColor} />
          </TouchableOpacity>

          <View style={styles.navInfo}>
            <Text style={styles.navMonth}>
              {viewMode === "week"
                ? `${getMonthName(weekDates[0].date)} ${weekDates[0].date.getFullYear()}`
                : `${getMonthName(currentDate)} ${currentDate.getFullYear()}`}
            </Text>
            {viewMode === "week" && (
              <Text style={styles.navRange}>
                {weekDates[0].dayNumber} - {weekDates[6].dayNumber}
              </Text>
            )}
          </View>

          <TouchableOpacity style={styles.todayButton} onPress={goToToday}>
            <Text style={[styles.todayButtonText, { color: childColor }]}>
              Aujourd&apos;hui
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navButton}
            onPress={viewMode === "week" ? goToNextWeek : goToNextMonth}
          >
            <ChevronRight size={18} color={childColor} />
          </TouchableOpacity>
        </View>

        {/* Carte résumé */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Users size={16} color={colors.textSecondary} />
              <Text style={styles.summaryValue}>{totalSessions}</Text>
              <Text style={styles.summaryLabel}>Sessions</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <User size={16} color={colors.textSecondary} />
              <Text style={styles.summaryValue}>{totalTutors}</Text>
              <Text style={styles.summaryLabel}>Tuteurs</Text>
            </View>
          </View>
        </View>

        {viewMode === "week" ? (
          // Vue semaine
          <View style={styles.weekContainer}>
            {weekDates.map((day, index) => {
              const today = isToday(day.date);
              return (
                <Animated.View
                  key={index}
                  entering={FadeInDown.delay(100 + index * 50).duration(400)}
                  style={[styles.dayCard, today && styles.dayCardToday]}
                >
                  <View style={styles.dayHeader}>
                    <Text
                      style={[styles.dayName, today && { color: childColor }]}
                    >
                      {day.dayName}
                    </Text>
                    <View
                      style={[
                        styles.dayNumber,
                        today && { backgroundColor: childColor },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayNumberText,
                          today && { color: "white" },
                        ]}
                      >
                        {day.dayNumber}
                      </Text>
                    </View>
                  </View>

                  {day.sessions.length > 0 ? (
                    <View style={styles.sessionsList}>
                      {day.sessions.map((session) => (
                        <TouchableOpacity
                          key={session.id}
                          style={styles.sessionCard}
                          onPress={() => {
                            if (
                              session.isSelfDirected &&
                              session.calendarEvent
                            ) {
                              setEditEvent(session.calendarEvent);
                              setShowCreateSheet(true);
                            } else {
                              setSelectedDay(day);
                            }
                          }}
                        >
                          <View style={styles.sessionHeader}>
                            <View
                              style={[
                                styles.sessionTime,
                                {
                                  backgroundColor: session.subjectColor + "15",
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.sessionTimeText,
                                  { color: session.subjectColor },
                                ]}
                              >
                                {session.time}
                              </Text>
                            </View>
                            {session.isSelfDirected ? (
                              <View style={styles.autonomeBadge}>
                                <BookOpen
                                  size={10}
                                  color={session.subjectColor}
                                />
                                <Text
                                  style={[
                                    styles.autonomeBadgeText,
                                    { color: session.subjectColor },
                                  ]}
                                >
                                  Autonome
                                </Text>
                              </View>
                            ) : (
                              <View style={styles.sessionMode}>
                                {session.mode === "online" ? (
                                  <Video size={12} color={childColor} />
                                ) : (
                                  <MapPin size={12} color={childColor} />
                                )}
                              </View>
                            )}
                          </View>

                          <View style={styles.sessionContent}>
                            <Text style={styles.sessionSubject}>
                              {session.subject}
                            </Text>
                            {session.isSelfDirected ? (
                              <View style={styles.sessionTutor}>
                                <User size={12} color={session.subjectColor} />
                                <Text
                                  style={[
                                    styles.tutorName,
                                    { color: session.subjectColor },
                                  ]}
                                >
                                  Individuel
                                </Text>
                              </View>
                            ) : (
                              <View style={styles.sessionTutor}>
                                {session.tutorAvatar ? (
                                  <Image
                                    source={{ uri: session.tutorAvatar }}
                                    style={styles.tutorAvatar}
                                  />
                                ) : (
                                  <View
                                    style={[
                                      styles.tutorAvatar,
                                      {
                                        backgroundColor:
                                          session.subjectColor + "20",
                                        justifyContent: "center",
                                        alignItems: "center",
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={{
                                        fontSize: 10,
                                        fontWeight: "600",
                                        color: session.subjectColor,
                                      }}
                                    >
                                      {session.tutorName
                                        ?.charAt(0)
                                        .toUpperCase()}
                                    </Text>
                                  </View>
                                )}
                                <Text style={styles.tutorName}>
                                  {session.tutorName}
                                </Text>
                              </View>
                            )}
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : (
                    <View style={styles.emptyDay}>
                      <Text style={styles.emptyDayText}>Aucune séance</Text>
                    </View>
                  )}
                </Animated.View>
              );
            })}
          </View>
        ) : (
          // Vue mois
          <View style={styles.monthContainer}>
            <View style={styles.weekdays}>
              {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map(
                (day, idx) => (
                  <Text key={idx} style={styles.weekdayText}>
                    {day}
                  </Text>
                ),
              )}
            </View>

            <View style={styles.monthGrid}>
              {monthDates.map((day, index) => {
                const today = isToday(day.date);
                const isCurrentMonth =
                  day.date.getMonth() === currentDate.getMonth();
                return (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.monthDay,
                      !isCurrentMonth && styles.monthDayOther,
                      today && styles.monthDayToday,
                    ]}
                    onPress={() => setSelectedDay(day)}
                  >
                    <Text
                      style={[
                        styles.monthDayNumber,
                        !isCurrentMonth && styles.monthDayNumberOther,
                        today && { color: childColor, fontWeight: "700" },
                      ]}
                    >
                      {day.dayNumber}
                    </Text>
                    {day.sessions.length > 0 && (
                      <View style={styles.monthDayDots}>
                        {day.sessions.map((session, idx) => (
                          <View
                            key={idx}
                            style={[
                              styles.monthDayDot,
                              { backgroundColor: session.subjectColor },
                            ]}
                          />
                        ))}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Légende */}
        <View style={styles.legend}>
          <Text style={styles.legendTitle}>Légende</Text>
          <View style={styles.legendItems}>
            <View style={styles.legendItem}>
              <Video size={14} color={colors.accent} />
              <Text style={styles.legendText}>En ligne</Text>
            </View>
            <View style={styles.legendItem}>
              <MapPin size={14} color={colors.accent} />
              <Text style={styles.legendText}>Présentiel</Text>
            </View>
            <View style={styles.legendItem}>
              <BookOpen size={14} color={colors.accent} />
              <Text style={styles.legendText}>Autonome</Text>
            </View>
          </View>
        </View>

        {/* Bouton Add source */}
        <TouchableOpacity style={styles.sourceButton}>
          <Text style={styles.sourceButtonText}>+ Demander une session</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal détails du jour */}
      <Modal visible={selectedDay !== null} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalDate}>
                  {selectedDay && getFullDayName(selectedDay.date)}{" "}
                  {selectedDay?.dayNumber}
                </Text>
                <Text style={styles.modalMonth}>
                  {selectedDay && getMonthName(selectedDay.date)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setSelectedDay(null)}
              >
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {selectedDay && selectedDay.sessions.length > 0 ? (
              <ScrollView style={styles.modalSessions}>
                {selectedDay.sessions.map((session) => (
                  <TouchableOpacity
                    key={session.id}
                    style={styles.modalSessionCard}
                    onPress={() => {
                      if (session.isSelfDirected && session.calendarEvent) {
                        setSelectedDay(null);
                        setEditEvent(session.calendarEvent);
                        setShowCreateSheet(true);
                      }
                    }}
                    activeOpacity={session.isSelfDirected ? 0.7 : 1}
                  >
                    <View style={styles.modalSessionHeader}>
                      <View
                        style={[
                          styles.modalSessionTime,
                          { backgroundColor: session.subjectColor + "15" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.modalSessionTimeText,
                            { color: session.subjectColor },
                          ]}
                        >
                          {session.time}
                        </Text>
                      </View>
                      {session.isSelfDirected ? (
                        <View style={styles.modalSessionMode}>
                          <BookOpen size={12} color={session.subjectColor} />
                          <Text
                            style={[
                              styles.modalSessionModeText,
                              { color: session.subjectColor },
                            ]}
                          >
                            Autonome
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.modalSessionMode}>
                          {session.mode === "online" ? (
                            <>
                              <Video size={12} color={colors.accent} />
                              <Text style={styles.modalSessionModeText}>
                                En ligne
                              </Text>
                            </>
                          ) : (
                            <>
                              <MapPin size={12} color={colors.accent} />
                              <Text style={styles.modalSessionModeText}>
                                {session.location}
                              </Text>
                            </>
                          )}
                        </View>
                      )}
                    </View>

                    <View style={styles.modalSessionBody}>
                      <Text style={styles.modalSessionSubject}>
                        {session.subject}
                      </Text>
                      {session.isSelfDirected ? (
                        <View style={styles.modalSessionTutor}>
                          <View
                            style={[
                              styles.modalTutorAvatar,
                              {
                                backgroundColor: session.subjectColor + "20",
                                justifyContent: "center",
                                alignItems: "center",
                              },
                            ]}
                          >
                            <User size={14} color={session.subjectColor} />
                          </View>
                          <View>
                            <Text style={styles.modalTutorName}>
                              Individuel
                            </Text>
                            <Text style={styles.modalTutorDuration}>
                              {session.duration} minutes
                            </Text>
                          </View>
                        </View>
                      ) : (
                        <View style={styles.modalSessionTutor}>
                          {session.tutorAvatar ? (
                            <Image
                              source={{ uri: session.tutorAvatar }}
                              style={styles.modalTutorAvatar}
                            />
                          ) : (
                            <View
                              style={[
                                styles.modalTutorAvatar,
                                {
                                  backgroundColor: session.subjectColor + "20",
                                  justifyContent: "center",
                                  alignItems: "center",
                                },
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 14,
                                  fontWeight: "600",
                                  color: session.subjectColor,
                                }}
                              >
                                {session.tutorName?.charAt(0).toUpperCase()}
                              </Text>
                            </View>
                          )}
                          <View>
                            <Text style={styles.modalTutorName}>
                              {session.tutorName}
                            </Text>
                            <Text style={styles.modalTutorDuration}>
                              {session.duration} minutes
                            </Text>
                          </View>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.modalEmpty}>
                <Calendar size={40} color="#CBD5E1" />
                <Text style={styles.modalEmptyText}>Aucune séance prévue</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* FAB */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: childColor }]}
        onPress={() => {
          setEditEvent(undefined);
          setShowCreateSheet(true);
        }}
      >
        <Plus size={22} color="#fff" />
      </TouchableOpacity>

      <CreateSelfDirectedSessionSheet
        visible={showCreateSheet}
        onClose={() => {
          setShowCreateSheet(false);
          setEditEvent(undefined);
        }}
        childId={childId}
        editEvent={editEvent}
      />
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
      paddingBottom: 40,
    },

    // Header
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 16,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    headerCenter: {
      alignItems: "center",
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    headerSubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    viewModeButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },

    // Navigation
    navigation: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surfaceSecondary,
      marginHorizontal: 20,
      marginTop: 20,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    navButton: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    navInfo: {
      alignItems: "center",
    },
    navMonth: {
      fontFamily: FONTS.fredoka,
      fontSize: 15,
      color: colors.textPrimary,
    },
    navRange: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    todayButton: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    todayButtonText: {
      fontSize: 12,
      fontWeight: "600",
    },

    // Summary Card
    summaryCard: {
      backgroundColor: colors.surfaceSecondary,
      marginHorizontal: 20,
      marginTop: 16,
      padding: 16,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    summaryRow: {
      flexDirection: "row",
      justifyContent: "space-around",
      alignItems: "center",
    },
    summaryItem: {
      alignItems: "center",
    },
    summaryValue: {
      fontFamily: FONTS.fredoka,
      fontSize: 22,
      color: colors.textPrimary,
      marginTop: 6,
      marginBottom: 2,
    },
    summaryLabel: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    summaryDivider: {
      width: 1,
      height: 40,
      backgroundColor: colors.surfaceTertiary,
    },

    // Week View
    weekContainer: {
      paddingHorizontal: 20,
      marginTop: 16,
      gap: 12,
    },
    dayCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    dayCardToday: {
      borderColor: colors.accent,
    },
    dayHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    dayName: {
      fontFamily: FONTS.fredoka,
      fontSize: 15,
      color: colors.textPrimary,
    },
    dayNumber: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
    },
    dayNumberText: {
      fontSize: 13,
      color: colors.textPrimary,
      fontWeight: "600",
    },
    sessionsList: {
      gap: 10,
    },
    sessionCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    sessionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    sessionTime: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    sessionTimeText: {
      fontSize: 12,
      fontWeight: "600",
    },
    sessionMode: {
      width: 24,
      height: 24,
      borderRadius: 6,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
    },
    sessionContent: {
      gap: 4,
    },
    sessionSubject: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    sessionTutor: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    tutorAvatar: {
      width: 20,
      height: 20,
      borderRadius: 6,
    },
    tutorName: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    emptyDay: {
      paddingVertical: 12,
      alignItems: "center",
    },
    emptyDayText: {
      fontSize: 12,
      color: colors.textMuted,
      fontStyle: "italic",
    },

    // Month View
    monthContainer: {
      backgroundColor: colors.surfaceSecondary,
      marginHorizontal: 20,
      marginTop: 16,
      padding: 16,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    weekdays: {
      flexDirection: "row",
      marginBottom: 12,
    },
    weekdayText: {
      flex: 1,
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: "600",
      textAlign: "center",
    },
    monthGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
    },
    monthDay: {
      width: "14.28%",
      aspectRatio: 1,
      padding: 4,
      alignItems: "center",
      justifyContent: "center",
    },
    monthDayOther: {
      opacity: 0.3,
    },
    monthDayToday: {
      backgroundColor: colors.accentLight,
      borderRadius: 8,
    },
    monthDayNumber: {
      fontSize: 14,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    monthDayNumberOther: {
      color: colors.textMuted,
    },
    monthDayDots: {
      flexDirection: "row",
      gap: 2,
    },
    monthDayDot: {
      width: 4,
      height: 4,
      borderRadius: 2,
    },

    // Legend
    legend: {
      backgroundColor: colors.surfaceSecondary,
      marginHorizontal: 20,
      marginTop: 20,
      marginBottom: 16,
      padding: 16,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    legendTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 15,
      color: colors.textPrimary,
      marginBottom: 10,
    },
    legendItems: {
      flexDirection: "row",
      gap: 20,
    },
    legendItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    legendText: {
      fontSize: 13,
      color: colors.textSecondary,
    },

    // Source Button
    sourceButton: {
      backgroundColor: colors.surfaceTertiary,
      marginHorizontal: 20,
      marginTop: 8,
      paddingVertical: 14,
      borderRadius: 30,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    sourceButtonText: {
      fontSize: 15,
      color: colors.textSecondary,
      fontWeight: "600",
    },

    // Modal
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      maxHeight: "80%",
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
      marginBottom: 16,
    },
    modalDate: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    modalMonth: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    modalClose: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    modalSessions: {
      gap: 12,
    },
    modalSessionCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    modalSessionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    modalSessionTime: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    modalSessionTimeText: {
      fontSize: 12,
      fontWeight: "600",
    },
    modalSessionMode: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    modalSessionModeText: {
      fontSize: 11,
      color: colors.accent,
      fontWeight: "600",
    },
    modalSessionBody: {
      gap: 8,
    },
    modalSessionSubject: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    modalSessionTutor: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    modalTutorAvatar: {
      width: 32,
      height: 32,
      borderRadius: 8,
    },
    modalTutorName: {
      fontSize: 14,
      color: colors.textPrimary,
      fontWeight: "600",
      marginBottom: 2,
    },
    modalTutorDuration: {
      fontSize: 11,
      color: colors.textSecondary,
    },
    modalEmpty: {
      alignItems: "center",
      paddingVertical: 40,
      gap: 16,
    },
    modalEmptyText: {
      fontSize: 15,
      color: colors.textMuted,
    },

    // Error
    errorContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    errorText: {
      fontSize: 16,
      color: "#EF4444",
      marginBottom: 16,
    },
    backButtonText: {
      color: "white",
      fontSize: 14,
      fontWeight: "600",
    },
    fab: {
      position: "absolute",
      bottom: 32,
      right: 20,
      width: 52,
      height: 52,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 6,
    },
    autonomeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: "transparent",
    },
    autonomeBadgeText: {
      fontSize: 10,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
    },
  });
