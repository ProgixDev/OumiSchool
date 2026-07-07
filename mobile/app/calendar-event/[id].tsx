import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Calendar,
  Clock,
  BookOpen,
  Play,
  CheckCircle,
  FileText,
  Video,
  Puzzle,
  File,
  Lock,
} from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import { useCalendarEvent, useUpdateCalendarEvent } from "@/hooks/api/calendar";
import { useSubjectMap } from "@/hooks/api/subjects";
import {
  useResources,
  useTrackResourceDownload,
  useRecordResourceView,
} from "@/hooks/api/resources";
import { useAppSelector } from "@/store/hooks";
import { CalendarEventResource } from "@/hooks/api/calendar/api";
import { useOpenResourceExternally } from "@/hooks/useOpenResourceExternally";

function resourceTypeIcon(type: string, color: string, size = 18) {
  switch (type) {
    case "video":
      return <Video size={size} color={color} />;
    case "interactive":
      return <Puzzle size={size} color={color} />;
    case "document":
      return <FileText size={size} color={color} />;
    default:
      return <File size={size} color={color} />;
  }
}

function formatDisplayTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDisplayDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function CalendarEventDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data: event, isLoading } = useCalendarEvent(id ?? "");
  const subjectMap = useSubjectMap();
  const updateMutation = useUpdateCalendarEvent();
  const { data: allResources = [] } = useResources({ status: "PUBLISHED" });
  const currentRole = useAppSelector((s) => s.auth.user?.role);
  const isChild = currentRole === "child";

  const visibleMaterials = useMemo(
    () =>
      (event?.lesson?.materials ?? []).filter((m) => !(isChild && m.locked)),
    [event?.lesson?.materials, isChild],
  );

  const { open: openResourceExternally } = useOpenResourceExternally();
  const trackDownload = useTrackResourceDownload();
  const recordView = useRecordResourceView();
  const [openError, setOpenError] = useState<string | null>(null);
  const [viewedIds, setViewedIds] = useState<Set<string>>(() => new Set());

  const totalResources = event?.resources?.length ?? 0;
  const viewedCount = viewedIds.size;
  const allViewed = totalResources > 0 && viewedCount >= totalResources;
  const inProgress = !event?.completed && viewedCount > 0 && !allViewed;

  const subject = event?.subjectId ? subjectMap.get(event.subjectId) : null;
  const accentColor = subject?.color ?? colors.accent;

  // Map resourceId → entitlement info for lesson materials
  const resourceEntitlementMap = useMemo(() => {
    const map = new Map<string, { hasEntitlement: boolean; isPaid: boolean }>();
    for (const r of allResources) {
      map.set(r.id, {
        hasEntitlement: !!r.hasEntitlement,
        isPaid: !!r.isPaid,
      });
    }
    return map;
  }, [allResources]);

  const durationMinutes = event?.endTime
    ? Math.round(
        (new Date(event.endTime).getTime() -
          new Date(event.startTime).getTime()) /
          60000,
      )
    : null;

  const handleMarkDone = async () => {
    if (!event) return;
    try {
      await updateMutation.mutateAsync({
        id: event.id,
        body: { completed: true },
      });
    } catch {
      Alert.alert("Erreur", "Impossible de marquer comme terminée.");
    }
  };

  const launchResource = async (resource: CalendarEventResource) => {
    const result = await openResourceExternally(resource.id);
    if (result.success) {
      trackDownload.mutate(resource.id);
      recordView.mutate(resource.id);

      setViewedIds((prev) => {
        if (prev.has(resource.id)) return prev;
        const next = new Set(prev);
        next.add(resource.id);

        // Auto-complete event when all resources have been launched
        if (
          event &&
          !event.completed &&
          totalResources > 0 &&
          next.size >= totalResources
        ) {
          updateMutation
            .mutateAsync({ id: event.id, body: { completed: true } })
            .catch(() => undefined);
        }
        return next;
      });
    } else {
      setOpenError(result.error);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator
          size="large"
          color={colors.accent}
          style={{ marginTop: 60 }}
        />
      </SafeAreaView>
    );
  }

  if (!event) {
    return (
      <SafeAreaView style={styles.container}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ArrowLeft size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.errorText}>Session introuvable</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ArrowLeft size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Session autonome</Text>
          {event.completed ? (
            <View style={styles.doneBadge}>
              <CheckCircle size={12} color="#10B981" />
              <Text style={styles.doneBadgeText}>Terminée</Text>
            </View>
          ) : inProgress ? (
            <View style={styles.inProgressBadge}>
              <Text style={styles.inProgressBadgeText}>
                En cours · {viewedCount}/{totalResources}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Subject badge */}
        {subject && (
          <View
            style={[
              styles.subjectBadge,
              { backgroundColor: accentColor + "18" },
            ]}
          >
            <View
              style={[styles.subjectDot, { backgroundColor: accentColor }]}
            />
            <Text style={[styles.subjectName, { color: accentColor }]}>
              {subject.name}
            </Text>
          </View>
        )}

        {/* Title */}
        <Text style={styles.title}>{event.title}</Text>

        {/* Time info */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Calendar size={16} color={accentColor} />
            </View>
            <Text style={styles.infoText}>
              {formatDisplayDate(event.startTime)}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Clock size={16} color={accentColor} />
            </View>
            <Text style={styles.infoText}>
              {formatDisplayTime(event.startTime)}
              {event.endTime ? ` → ${formatDisplayTime(event.endTime)}` : ""}
              {durationMinutes ? `  ·  ${durationMinutes} min` : ""}
            </Text>
          </View>
        </View>

        {/* Description */}
        {event.description && (
          <View style={styles.descCard}>
            <Text style={styles.descLabel}>Description</Text>
            <Text style={styles.descText}>{event.description}</Text>
          </View>
        )}

        {/* Lesson (when event has a lesson attached) */}
        {event.lesson && (
          <View
            style={[
              styles.lessonCard,
              {
                borderColor: accentColor + "55",
                backgroundColor: accentColor + "0D",
              },
            ]}
          >
            <View style={styles.lessonHeader}>
              <View
                style={[
                  styles.lessonIconWrap,
                  { backgroundColor: accentColor + "22" },
                ]}
              >
                <BookOpen size={18} color={accentColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.lessonLabel}>LEÇON</Text>
                <Text style={styles.lessonTitle}>{event.lesson.title}</Text>
              </View>
            </View>
            {event.lesson.description ? (
              <Text style={styles.lessonDescription}>
                {event.lesson.description}
              </Text>
            ) : null}
            {visibleMaterials.length > 0 ? (
              <View style={styles.lessonMaterialsWrap}>
                <Text style={styles.lessonMaterialsLabel}>
                  Contenu de la leçon
                </Text>
                {visibleMaterials.map((m) => {
                  const entitlement = m.resourceId
                    ? resourceEntitlementMap.get(m.resourceId)
                    : null;
                  const isLocked =
                    m.locked ||
                    (!!m.resourceId &&
                      entitlement &&
                      !entitlement.hasEntitlement);
                  return (
                    <View key={m.id} style={styles.lessonMaterialRow}>
                      <FileText size={13} color={colors.textSecondary} />
                      <Text
                        style={[
                          styles.lessonMaterialTitle,
                          isLocked && styles.lessonMaterialTitleLocked,
                        ]}
                        numberOfLines={1}
                      >
                        {m.title}
                      </Text>
                      {isLocked ? (
                        <View style={styles.lessonMaterialLockBadge}>
                          <Lock size={10} color={colors.textMuted} />
                          <Text style={styles.lessonMaterialLockBadgeText}>
                            {entitlement?.isPaid
                              ? "Achat requis"
                              : "Verrouillé"}
                          </Text>
                        </View>
                      ) : m.resourceId && entitlement?.hasEntitlement ? (
                        <View style={styles.lessonMaterialOwnedBadge}>
                          <CheckCircle size={10} color="#10B981" />
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        )}

        {/* Resources */}
        {(event.resources ?? []).length > 0 && (
          <View style={styles.resourcesSection}>
            <Text style={styles.sectionLabel}>
              {event.lesson ? "Ressources supplémentaires" : "Ressources"}
            </Text>
            {(event.resources ?? []).map((r) => {
              const isViewed = viewedIds.has(r.id);
              return (
                <View key={r.id} style={styles.resourceCard}>
                  <View
                    style={[
                      styles.resourceIcon,
                      { backgroundColor: accentColor + "18" },
                    ]}
                  >
                    {resourceTypeIcon(r.type, accentColor)}
                  </View>
                  <View style={styles.resourceInfo}>
                    <Text style={styles.resourceTitle} numberOfLines={1}>
                      {r.title}
                    </Text>
                    <Text style={styles.resourceSubject}>{r.subject}</Text>
                  </View>
                  {isViewed && (
                    <View style={styles.viewedBadge}>
                      <CheckCircle size={14} color="#10B981" />
                    </View>
                  )}
                  <TouchableOpacity
                    style={[styles.launchBtn, { backgroundColor: accentColor }]}
                    onPress={() => launchResource(r)}
                  >
                    <Play size={14} color="#fff" />
                    <Text style={styles.launchBtnText}>
                      {isViewed ? "Relancer" : "Lancer"}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        {/* Mark done */}
        {!event.completed && (
          <TouchableOpacity
            style={[
              styles.doneBtn,
              updateMutation.isPending && styles.doneBtnDisabled,
            ]}
            onPress={handleMarkDone}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? (
              <ActivityIndicator size="small" color="#10B981" />
            ) : (
              <>
                <CheckCircle size={18} color="#10B981" />
                <Text style={styles.doneBtnText}>Marquer comme terminée</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal
        visible={!!openError}
        transparent
        animationType="fade"
        onRequestClose={() => setOpenError(null)}
      >
        <View style={styles.errorModalOverlay}>
          <View style={styles.errorModalContent}>
            <Text style={styles.errorModalTitle}>Ouverture impossible</Text>
            <Text style={styles.errorModalMessage}>{openError}</Text>
            <TouchableOpacity
              style={styles.errorModalBtn}
              onPress={() => setOpenError(null)}
            >
              <Text style={styles.errorModalBtnText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { paddingHorizontal: 20, paddingTop: 16 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
    },
    headerCenter: { flex: 1, alignItems: "center", gap: 4 },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
    },
    doneBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#10B98118",
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    doneBadgeText: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: "#10B981",
    },
    inProgressBadge: {
      backgroundColor: "#F59E0B22",
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    inProgressBadgeText: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: "#B45309",
      fontWeight: "600",
    },
    viewedBadge: {
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#10B98118",
    },
    subjectBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      alignSelf: "flex-start",
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 6,
      marginBottom: 12,
    },
    subjectDot: { width: 8, height: 8, borderRadius: 4 },
    subjectName: {
      fontSize: 14,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
    },
    title: {
      fontFamily: FONTS.fredoka,
      fontSize: 26,
      color: colors.textPrimary,
      marginBottom: 20,
    },
    infoCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 16,
    },
    infoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    infoIcon: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
    },
    infoText: {
      flex: 1,
      fontSize: 15,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 12,
    },
    descCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 16,
    },
    descLabel: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 8,
    },
    descText: {
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
      lineHeight: 21,
    },
    lessonCard: {
      borderWidth: 1,
      borderRadius: 16,
      padding: 14,
      marginBottom: 16,
    },
    lessonHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 8,
    },
    lessonIconWrap: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    lessonLabel: {
      fontSize: 10,
      fontFamily: FONTS.secondary,
      letterSpacing: 1,
      color: colors.textMuted,
      marginBottom: 2,
    },
    lessonTitle: {
      fontSize: 16,
      fontFamily: FONTS.secondary,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    lessonDescription: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      lineHeight: 18,
      marginBottom: 10,
    },
    lessonMaterialsWrap: {
      marginTop: 4,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 6,
    },
    lessonMaterialsLabel: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    lessonMaterialRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 4,
    },
    lessonMaterialTitle: {
      flex: 1,
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
    },
    lessonMaterialTitleLocked: {
      color: colors.textMuted,
    },
    lessonMaterialLockBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    lessonMaterialLockBadgeText: {
      fontSize: 10,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
      fontWeight: "600",
    },
    lessonMaterialOwnedBadge: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
    },
    resourcesSection: { marginBottom: 16 },
    sectionLabel: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 12,
    },
    resourceCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      marginBottom: 8,
      gap: 12,
    },
    resourceIcon: {
      width: 40,
      height: 40,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
    },
    resourceInfo: { flex: 1 },
    resourceTitle: {
      fontSize: 14,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    resourceSubject: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
      marginTop: 2,
    },
    launchBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
    },
    launchBtnText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: "#fff",
    },
    doneBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      borderRadius: 16,
      borderWidth: 2,
      borderColor: "#10B981",
      paddingVertical: 14,
      marginBottom: 8,
    },
    doneBtnDisabled: { opacity: 0.4 },
    doneBtnText: {
      fontSize: 15,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: "#10B981",
    },
    errorText: {
      textAlign: "center",
      color: colors.textMuted,
      fontFamily: FONTS.secondary,
      fontSize: 16,
      marginTop: 40,
    },
    errorModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    errorModalContent: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 24,
      width: "100%",
      alignItems: "center",
    },
    errorModalTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 8,
    },
    errorModalMessage: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      marginBottom: 20,
      lineHeight: 20,
    },
    errorModalBtn: {
      paddingVertical: 12,
      paddingHorizontal: 32,
      backgroundColor: colors.primary,
      borderRadius: 20,
    },
    errorModalBtnText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "600",
    },
  });
