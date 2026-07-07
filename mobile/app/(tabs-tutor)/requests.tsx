import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Pressable,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  CheckCircle,
  XCircle,
  Clock,
  MapPin,
  Video,
  Calendar,
  User,
  Inbox,
} from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import { useAcceptSession, useRejectSession } from "@/hooks/api/sessions";
import { useMySessions } from "@/hooks/api/tutors";
import { resolveSubjectDisplayName } from "@/utils/sessionDisplay";
import { colorForSubject } from "@/utils/subjectColor";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

interface TutoringRequest {
  id: string;
  parentName: string;
  parentAvatar: string | null;
  childName: string;
  childAge: number;
  childGrade: string;
  subject: string;
  subjectColor: string;
  mode: "online" | "inPerson";
  location?: string;
  preferredDay: string;
  preferredTime: string;
  message?: string;
  requestedDate: string;
  status: TabType;
  pricePerHour: number;
}

type TabType = "pending" | "accepted" | "scheduled" | "completed" | "declined";
type ApiLike = Record<string, unknown>;

function asRecord(value: unknown): ApiLike | null {
  return typeof value === "object" && value !== null
    ? (value as ApiLike)
    : null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function statusFromApi(status: string): TabType {
  const key = status.toUpperCase();
  if (key === "PENDING" || key === "REQUESTED") return "pending";
  if (key === "REJECTED" || key === "DECLINED" || key === "CANCELLED")
    return "declined";
  if (key === "SCHEDULED") return "scheduled";
  if (key === "COMPLETED") return "completed";
  return "accepted";
}

function formatRelativeDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Récente";
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.max(1, Math.floor(diffMs / 60000));
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Il y a ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  return `Il y a ${diffDays} j`;
}

function formatDayAndTimeRange(startValue: string, endValue: string) {
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { day: "À planifier", range: "Heure à confirmer" };
  }
  const day = start.toLocaleDateString("fr-FR", { weekday: "long" });
  const startLabel = start.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const endLabel = end.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return {
    day: day.charAt(0).toUpperCase() + day.slice(1),
    range: `${startLabel} - ${endLabel}`,
  };
}

export default function TutorRequestsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [selectedTab, setSelectedTab] = useState<TabType>("pending");
  const { data: mySessionsData = [] } = useMySessions();
  const acceptSession = useAcceptSession();
  const rejectSession = useRejectSession();
  const [localStatusById, setLocalStatusById] = useState<
    Record<string, TabType>
  >({});

  const requests = useMemo((): TutoringRequest[] => {
    const rows = Array.isArray(mySessionsData) ? mySessionsData : [];
    console.log(
      "[TutorRequests] raw sessions:",
      rows.map((r) => ({
        id: (r as unknown as ApiLike)?.id,
        status: (r as unknown as ApiLike)?.status,
      })),
    );
    return rows
      .map((row) => {
        const session = asRecord(row);
        if (!session) return null;

        const id = asString(session.id);
        if (!id) return null;
        const child = asRecord(session.child);
        const parent = asRecord(session.parent);
        const childParent = asRecord(child?.parent);
        const user =
          asRecord(parent?.user) ??
          asRecord(childParent?.user) ??
          asRecord(session.user);

        const firstName =
          asString(parent?.firstName) || asString(childParent?.firstName);
        const lastName =
          asString(parent?.lastName) || asString(childParent?.lastName);
        const email = asString(user?.email);
        const parentName =
          `${firstName} ${lastName}`.trim() ||
          (email ? email.split("@")[0] : "Parent");

        const childName = asString(child?.name, "Élève");
        const childAge = asNumber(child?.age, 0);
        const childGrade = asString(child?.grade, "—");
        const subject = resolveSubjectDisplayName(session, "Cours");
        const mode =
          asString(session.mode) === "presential" ? "inPerson" : "online";
        const rawStatus = asString(session.status);
        const mappedStatus = statusFromApi(rawStatus);
        const status = localStatusById[id] ?? mappedStatus;
        console.log(
          `[TutorRequests] session ${id}: raw="${rawStatus}" mapped="${mappedStatus}" final="${status}"`,
        );
        const dayTime = formatDayAndTimeRange(
          asString(session.startTime),
          asString(session.endTime),
        );

        return {
          id,
          parentName,
          parentAvatar: null,
          childName,
          childAge,
          childGrade,
          subject,
          subjectColor: colorForSubject(subject),
          mode,
          location: mode === "inPerson" ? "Présentiel" : undefined,
          preferredDay: dayTime.day,
          preferredTime: dayTime.range,
          message: asString(session.message) || asString(session.note),
          requestedDate: formatRelativeDate(
            asString(session.createdAt, asString(session.startTime)),
          ),
          status,
          pricePerHour:
            asNumber(session.pricePerHour) ||
            asNumber(session.hourlyRate) ||
            asNumber(session.price),
        } as TutoringRequest;
      })
      .filter((item): item is TutoringRequest => item != null);
  }, [localStatusById, mySessionsData]);

  const handleAccept = async (requestId: string) => {
    const previous = localStatusById[requestId];
    setLocalStatusById((prev) => ({ ...prev, [requestId]: "accepted" }));
    try {
      await acceptSession.mutateAsync(requestId);
    } catch {
      setLocalStatusById((prev) => ({
        ...prev,
        [requestId]: previous ?? "pending",
      }));
      Alert.alert("Erreur", "Impossible d'accepter la demande.");
    }
  };

  const handleDecline = async (requestId: string) => {
    const previous = localStatusById[requestId];
    setLocalStatusById((prev) => ({ ...prev, [requestId]: "declined" }));
    try {
      await rejectSession.mutateAsync(requestId);
    } catch {
      setLocalStatusById((prev) => ({
        ...prev,
        [requestId]: previous ?? "pending",
      }));
      Alert.alert("Erreur", "Impossible de refuser la demande.");
    }
  };

  const filteredRequests = requests.filter((req) => req.status === selectedTab);
  console.log(
    `[TutorRequests] tab="${selectedTab}" showing ${filteredRequests.length} items:`,
    filteredRequests.map((r) => ({ id: r.id, status: r.status })),
  );
  const pendingCount = requests.filter(
    (req) => req.status === "pending",
  ).length;

  const tabs: { key: TabType; label: string }[] = [
    { key: "pending", label: "En attente" },
    { key: "accepted", label: "Acceptées" },
    { key: "scheduled", label: "Programmées" },
    { key: "completed", label: "Terminées" },
    { key: "declined", label: "Refusées" },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header simple */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerLabel}>DEMANDES</Text>
            <Text style={styles.headerTitle}>Demandes reçues</Text>
          </View>
          {pendingCount > 0 && (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>{pendingCount}</Text>
            </View>
          )}
        </View>

        {/* Carte statistiques */}
        <View style={styles.statsCard}>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{requests.length}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{pendingCount}</Text>
              <Text style={styles.statLabel}>En attente</Text>
            </View>
          </View>
        </View>

        {/* Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
          style={styles.tabsScroll}
        >
          {tabs.map((tab) => (
            <Pressable
              key={tab.key}
              style={[styles.tab, selectedTab === tab.key && styles.tabActive]}
              onPress={() => setSelectedTab(tab.key)}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.tabText,
                  selectedTab === tab.key && styles.tabTextActive,
                ]}
              >
                {tab.label}
              </Text>
              {tab.key === "pending" && pendingCount > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{pendingCount}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </ScrollView>

        {/* Liste des demandes */}
        <View style={styles.requestsList}>
          {filteredRequests.length > 0 ? (
            filteredRequests.map((request) => (
              <TouchableOpacity
                key={request.id}
                style={[
                  styles.requestCard,
                  { borderLeftColor: request.subjectColor },
                ]}
                activeOpacity={0.7}
                onPress={() => router.push(`/sessions/${request.id}`)}
              >
                {/* En-tête avec parent */}
                <View style={styles.requestHeader}>
                  {request.parentAvatar ? (
                    <Image
                      source={{ uri: request.parentAvatar }}
                      style={styles.parentAvatar}
                    />
                  ) : (
                    <View
                      style={[
                        styles.parentAvatar,
                        styles.parentAvatarPlaceholder,
                        { backgroundColor: request.subjectColor + "20" },
                      ]}
                    >
                      <Text
                        style={[
                          styles.parentAvatarInitial,
                          { color: request.subjectColor },
                        ]}
                      >
                        {request.parentName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.parentInfo}>
                    <Text style={styles.parentName}>{request.parentName}</Text>
                    <Text style={styles.requestTime}>
                      {request.requestedDate}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.subjectPill,
                      { backgroundColor: request.subjectColor + "15" },
                    ]}
                  >
                    <Text
                      style={[
                        styles.subjectPillText,
                        { color: request.subjectColor },
                      ]}
                    >
                      {request.subject}
                    </Text>
                  </View>
                </View>

                {/* Infos enfant */}
                <View style={styles.childInfo}>
                  <User size={12} color="#64748B" />
                  <Text style={styles.childText}>
                    {request.childName} • {request.childAge} ans •{" "}
                    {request.childGrade}
                  </Text>
                </View>

                {/* Détails session */}
                <View style={styles.details}>
                  <View style={styles.detailItem}>
                    <Calendar size={12} color="#64748B" />
                    <Text style={styles.detailText}>
                      {request.preferredDay} • {request.preferredTime}
                    </Text>
                  </View>
                  <View style={styles.detailItem}>
                    {request.mode === "online" ? (
                      <>
                        <Video size={12} color="#6366F1" />
                        <Text style={styles.detailText}>En ligne</Text>
                      </>
                    ) : (
                      <>
                        <MapPin size={12} color="#6366F1" />
                        <Text style={styles.detailText}>
                          {request.location}
                        </Text>
                      </>
                    )}
                  </View>
                </View>

                {/* Message (optionnel) */}
                {request.message && (
                  <View style={styles.messageBox}>
                    <Text style={styles.messageText}>
                      &quot;{request.message}&quot;
                    </Text>
                  </View>
                )}

                {/* Prix */}
                <View style={styles.priceRow}>
                  <Clock size={12} color="#64748B" />
                  <Text style={styles.priceText}>
                    {request.pricePerHour} € / heure
                  </Text>
                </View>

                {/* Actions ou statut */}
                {request.status === "pending" && (
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={styles.declineButton}
                      onPress={() => handleDecline(request.id)}
                    >
                      <XCircle size={16} color="#EF4444" />
                      <Text style={styles.declineText}>Refuser</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.acceptButton}
                      onPress={() => handleAccept(request.id)}
                    >
                      <CheckCircle size={16} color="white" />
                      <Text style={styles.acceptText}>Accepter</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {request.status === "accepted" && (
                  <View style={styles.statusAccepted}>
                    <CheckCircle size={14} color="#10B981" />
                    <Text style={styles.statusAcceptedText}>Acceptée</Text>
                  </View>
                )}

                {request.status === "declined" && (
                  <View style={styles.statusDeclined}>
                    <XCircle size={14} color="#EF4444" />
                    <Text style={styles.statusDeclinedText}>Refusée</Text>
                  </View>
                )}

                {request.status === "scheduled" && (
                  <View style={styles.statusScheduled}>
                    <Calendar size={14} color="#6366F1" />
                    <Text style={styles.statusScheduledText}>Programmée</Text>
                  </View>
                )}

                {request.status === "completed" && (
                  <View style={styles.statusCompleted}>
                    <CheckCircle size={14} color="#6B7280" />
                    <Text style={styles.statusCompletedText}>Terminée</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Inbox size={48} color={colors.divider} />
              <Text style={styles.emptyTitle}>Aucune demande</Text>
              <Text style={styles.emptyText}>
                {selectedTab === "pending" &&
                  "Vous n'avez aucune demande en attente"}
                {selectedTab === "accepted" &&
                  "Vous n'avez accepté aucune demande"}
                {selectedTab === "declined" &&
                  "Vous n'avez refusé aucune demande"}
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
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 16,
    },
    headerLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.accent,
      letterSpacing: 1.2,
      fontWeight: "700",
      marginBottom: 4,
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: colors.textPrimary,
    },
    headerBadge: {
      backgroundColor: "#EF4444",
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
      minWidth: 30,
      alignItems: "center",
    },
    headerBadgeText: {
      color: "white",
      fontSize: 14,
      fontWeight: "700",
    },

    // Stats Card
    statsCard: {
      backgroundColor: colors.surfaceSecondary,
      marginHorizontal: 24,
      marginBottom: 20,
      padding: 20,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    statsRow: {
      flexDirection: "row",
      justifyContent: "space-around",
      alignItems: "center",
    },
    statItem: {
      alignItems: "center",
    },
    statValue: {
      fontFamily: FONTS.fredoka,
      fontSize: 28,
      color: colors.textPrimary,
      marginBottom: 4,
    },
    statLabel: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    statDivider: {
      width: 1,
      height: 40,
      backgroundColor: colors.surfaceTertiary,
    },

    // Tabs
    tabsScroll: {
      marginHorizontal: 24,
      marginBottom: 20,
      flexGrow: 0,
    },
    tabsContainer: {
      flexDirection: "row",
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 16,
      padding: 4,
      gap: 4,
    },
    tab: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 12,
    },
    tabActive: {
      backgroundColor: colors.surface,
    },
    tabText: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    tabTextActive: {
      color: colors.accent,
    },
    tabBadge: {
      backgroundColor: "#EF4444",
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 8,
    },
    tabBadgeText: {
      fontSize: 10,
      color: "white",
      fontWeight: "700",
    },

    // Requests List
    requestsList: {
      paddingHorizontal: 24,
      gap: 16,
    },
    requestCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderLeftWidth: 4,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    requestHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 12,
    },
    parentAvatar: {
      width: 44,
      height: 44,
      borderRadius: 12,
      marginRight: 12,
    },
    parentAvatarPlaceholder: {
      justifyContent: "center",
      alignItems: "center",
    },
    parentAvatarInitial: {
      fontSize: 18,
      fontWeight: "600",
    },
    parentInfo: {
      flex: 1,
    },
    parentName: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    requestTime: {
      fontSize: 11,
      color: colors.textMuted,
    },
    subjectPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 6,
    },
    subjectPillText: {
      fontSize: 11,
      fontWeight: "600",
    },
    childInfo: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 8,
    },
    childText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    details: {
      gap: 4,
      marginBottom: 12,
    },
    detailItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    detailText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    messageBox: {
      backgroundColor: colors.surface,
      padding: 12,
      borderRadius: 12,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    messageText: {
      fontSize: 13,
      color: colors.textPrimary,
      fontStyle: "italic",
    },
    priceRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceTertiary,
      marginBottom: 12,
    },
    priceText: {
      fontSize: 14,
      color: colors.accent,
      fontWeight: "600",
    },

    // Actions
    actions: {
      flexDirection: "row",
      gap: 10,
    },
    declineButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: "#FEF2F2",
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "#FECACA",
    },
    declineText: {
      fontSize: 13,
      color: "#EF4444",
      fontWeight: "600",
    },
    acceptButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.accent,
      paddingVertical: 10,
      borderRadius: 12,
    },
    acceptText: {
      fontSize: 13,
      color: "white",
      fontWeight: "600",
    },

    // Status
    statusAccepted: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#D1FAE5",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      alignSelf: "flex-start",
    },
    statusAcceptedText: {
      fontSize: 12,
      color: "#10B981",
      fontWeight: "600",
    },
    statusDeclined: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#FEE2E2",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      alignSelf: "flex-start",
    },
    statusDeclinedText: {
      fontSize: 12,
      color: "#EF4444",
      fontWeight: "600",
    },
    statusScheduled: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#EEF2FF",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      alignSelf: "flex-start",
    },
    statusScheduledText: {
      fontSize: 12,
      color: "#6366F1",
      fontWeight: "600",
    },
    statusCompleted: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#F3F4F6",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      alignSelf: "flex-start",
    },
    statusCompletedText: {
      fontSize: 12,
      color: "#6B7280",
      fontWeight: "600",
    },

    // Empty State
    emptyState: {
      alignItems: "center",
      padding: 40,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    emptyTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginTop: 16,
      marginBottom: 8,
    },
    emptyText: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
    },

    // Source Button
  });
