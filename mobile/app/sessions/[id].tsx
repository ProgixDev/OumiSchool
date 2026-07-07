import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Linking,
  ActivityIndicator,
  Modal,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Video,
  Home,
  Clock,
  Calendar,
  User,
  BookOpen,
  ExternalLink,
  Link2,
  CheckCircle,
  XCircle,
  Ban,
  Coins,
  Wifi,
} from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import {
  useSession,
  useAcceptSession,
  useRejectSession,
  useCancelSession,
  useCompleteSession,
  useAddMeetingLink,
} from "@/hooks/api/sessions";
import { useAppSelector } from "@/store/hooks";
import { FeedbackModal } from "@/components/ui";

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  REQUESTED: { label: "En attente du tuteur", color: "#F59E0B" },
  ACCEPTED: { label: "En attente de paiement", color: "#8B5CF6" },
  PENDING_PAYMENT: { label: "Paiement en cours", color: "#6366F1" },
  SCHEDULED: { label: "Programmée", color: "#10B981" },
  COMPLETED: { label: "Terminée", color: "#6B7280" },
  CANCELLED: { label: "Annulée", color: "#EF4444" },
  REJECTED: { label: "Refusée", color: "#EF4444" },
};

export default function SessionDetailScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const params = useLocalSearchParams<{ id: string }>();
  const { data: session, isLoading } = useSession(params.id ?? "");
  const user = useAppSelector((s) => s.auth.user);
  const role = user?.role;

  const acceptSession = useAcceptSession();
  const rejectSession = useRejectSession();
  const cancelSession = useCancelSession();
  const addMeetingLink = useAddMeetingLink();
  const completeSession = useCompleteSession();

  const [meetingLinkInput, setMeetingLinkInput] = useState("");
  const [feedback, setFeedback] = useState<{
    visible: boolean;
    type: "error" | "success";
    title: string;
    message: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  if (isLoading || !session) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  const status = session.status;
  const isOnline = session.mode === "online";
  const tutorName = session.tutor?.user
    ? `${session.tutor.user.firstName ?? ""} ${session.tutor.user.lastName ?? ""}`.trim()
    : "Tuteur";
  const childName = session.child?.name ?? "Enfant";
  const subjectName = session.subject?.name ?? null;
  const startDate = new Date(session.startTime);
  const endDate = new Date(session.endTime);
  const dateLabel = startDate.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const timeLabel = `${startDate.getHours().toString().padStart(2, "0")}:${startDate.getMinutes().toString().padStart(2, "0")} - ${endDate.getHours().toString().padStart(2, "0")}:${endDate.getMinutes().toString().padStart(2, "0")}`;
  const durationMin = Math.max(
    1,
    Math.round((endDate.getTime() - startDate.getTime()) / 60000),
  );

  const badge = STATUS_CONFIG[status] ?? STATUS_CONFIG.REQUESTED;

  const canCancel = [
    "REQUESTED",
    "ACCEPTED",
    "PENDING_PAYMENT",
    "SCHEDULED",
  ].includes(status);

  const showError = (message: string) =>
    setFeedback({ visible: true, type: "error", title: "Erreur", message });

  const showSuccess = (title: string, message: string) =>
    setFeedback({ visible: true, type: "success", title, message });

  const handleAccept = async () => {
    try {
      await acceptSession.mutateAsync(session.id);
    } catch {
      showError("Impossible d'accepter la séance.");
    }
  };

  const handleReject = () => {
    setConfirmAction({
      title: "Refuser la séance",
      message: "Êtes-vous sûr de vouloir refuser cette séance ?",
      confirmLabel: "Oui, refuser",
      onConfirm: async () => {
        try {
          await rejectSession.mutateAsync(session.id);
        } catch {
          showError("Impossible de refuser la séance.");
        }
      },
    });
  };

  const handleCancel = () => {
    setConfirmAction({
      title: "Annuler la séance",
      message: "Êtes-vous sûr de vouloir annuler cette séance ?",
      confirmLabel: "Oui, annuler",
      onConfirm: async () => {
        try {
          await cancelSession.mutateAsync(session.id);
        } catch {
          showError("Impossible d'annuler la séance.");
        }
      },
    });
  };

  const handleComplete = () => {
    setConfirmAction({
      title: "Terminer la séance",
      message: "Confirmez-vous que cette séance est terminée ?",
      confirmLabel: "Oui, terminer",
      onConfirm: async () => {
        try {
          await completeSession.mutateAsync(session.id);
          showSuccess(
            "Séance terminée",
            "La séance a été marquée comme terminée.",
          );
        } catch {
          showError("Impossible de terminer la séance.");
        }
      },
    });
  };

  const handleAddMeetingLink = async () => {
    if (!meetingLinkInput.trim()) return;
    try {
      await addMeetingLink.mutateAsync({
        id: session.id,
        meetingLink: meetingLinkInput.trim(),
      });
      setMeetingLinkInput("");
      showSuccess("Lien ajouté", "Le parent a été notifié.");
    } catch {
      showError("Lien invalide ou erreur serveur.");
    }
  };

  const subjectInitial = (subjectName ?? "S").charAt(0).toUpperCase();
  const heroColor = badge.color;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Détails</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Card */}
        <View style={[styles.heroCard, { backgroundColor: heroColor }]}>
          <View style={styles.heroDecorCircle1} />
          <View style={styles.heroDecorCircle2} />

          <View style={styles.heroTop}>
            <View style={styles.statusChip}>
              <View style={styles.statusDot} />
              <Text style={styles.statusChipText}>{badge.label}</Text>
            </View>
            <View style={styles.modeChip}>
              {isOnline ? (
                <Wifi size={12} color="rgba(255,255,255,0.9)" />
              ) : (
                <Home size={12} color="rgba(255,255,255,0.9)" />
              )}
              <Text style={styles.modeChipText}>
                {isOnline ? "En ligne" : "Présentiel"}
              </Text>
            </View>
          </View>

          <View style={styles.heroBody}>
            <View style={styles.heroSubjectCircle}>
              <Text style={styles.heroSubjectInitial}>{subjectInitial}</Text>
            </View>
            <View style={styles.heroTextBlock}>
              {subjectName && (
                <Text style={styles.heroSubjectName}>{subjectName}</Text>
              )}
              <Text style={styles.heroDate}>{dateLabel}</Text>
              <Text style={styles.heroTime}>
                {timeLabel} ({durationMin} min)
              </Text>
            </View>
          </View>
        </View>

        {/* Quick Info Grid */}
        <View style={styles.infoGrid}>
          <View style={styles.infoTile}>
            <View
              style={[styles.infoTileIcon, { backgroundColor: "#8B5CF615" }]}
            >
              <User size={18} color="#8B5CF6" />
            </View>
            <Text style={styles.infoTileLabel}>
              {role === "tutor" ? "Élève" : "Tuteur"}
            </Text>
            <Text style={styles.infoTileValue} numberOfLines={1}>
              {role === "tutor" ? childName : tutorName}
            </Text>
          </View>

          <View style={styles.infoTile}>
            <View
              style={[styles.infoTileIcon, { backgroundColor: "#F59E0B15" }]}
            >
              <Calendar size={18} color="#F59E0B" />
            </View>
            <Text style={styles.infoTileLabel}>Date</Text>
            <Text style={styles.infoTileValue} numberOfLines={1}>
              {startDate.toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "short",
              })}
            </Text>
          </View>

          <View style={styles.infoTile}>
            <View
              style={[styles.infoTileIcon, { backgroundColor: "#10B98115" }]}
            >
              <Clock size={18} color="#10B981" />
            </View>
            <Text style={styles.infoTileLabel}>Durée</Text>
            <Text style={styles.infoTileValue}>{durationMin} min</Text>
          </View>

          <View style={styles.infoTile}>
            <View
              style={[styles.infoTileIcon, { backgroundColor: "#6366F115" }]}
            >
              <Coins size={18} color="#6366F1" />
            </View>
            <Text style={styles.infoTileLabel}>Prix</Text>
            <Text style={styles.infoTileValue}>
              {session.price?.toFixed(2) ?? "0.00"} €
            </Text>
          </View>
        </View>

        {/* Details Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Informations</Text>

          <View style={styles.detailRow}>
            <View style={styles.detailLeft}>
              {isOnline ? (
                <Video size={16} color={colors.accent} />
              ) : (
                <Home size={16} color={colors.accent} />
              )}
              <Text style={styles.detailLabel}>Mode</Text>
            </View>
            <Text style={styles.detailValue}>
              {isOnline ? "En ligne" : "En personne"}
            </Text>
          </View>

          {subjectName && (
            <View style={styles.detailRow}>
              <View style={styles.detailLeft}>
                <BookOpen size={16} color={colors.accent} />
                <Text style={styles.detailLabel}>Matière</Text>
              </View>
              <Text style={styles.detailValue}>{subjectName}</Text>
            </View>
          )}

          <View style={styles.detailRow}>
            <View style={styles.detailLeft}>
              <User size={16} color={colors.accent} />
              <Text style={styles.detailLabel}>
                {role === "tutor" ? "Élève" : "Tuteur"}
              </Text>
            </View>
            <Text style={styles.detailValue}>
              {role === "tutor" ? childName : tutorName}
            </Text>
          </View>

          <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
            <View style={styles.detailLeft}>
              <Clock size={16} color={colors.accent} />
              <Text style={styles.detailLabel}>Horaire</Text>
            </View>
            <Text style={styles.detailValue}>{timeLabel}</Text>
          </View>
        </View>

        {/* Meeting Link Section */}
        {isOnline && status === "SCHEDULED" && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Lien de réunion</Text>
            {session.meetingLink ? (
              <TouchableOpacity
                style={styles.meetingLinkRow}
                onPress={() => Linking.openURL(session.meetingLink!)}
              >
                <View style={styles.meetingLinkIconBg}>
                  <ExternalLink size={16} color="#10B981" />
                </View>
                <Text style={styles.meetingLinkText} numberOfLines={1}>
                  {session.meetingLink}
                </Text>
              </TouchableOpacity>
            ) : role === "tutor" ? (
              <View style={styles.meetingLinkInput}>
                <Link2 size={18} color={colors.textMuted} />
                <TextInput
                  style={styles.meetingInput}
                  placeholder="Coller le lien de réunion..."
                  placeholderTextColor={colors.textMuted}
                  value={meetingLinkInput}
                  onChangeText={setMeetingLinkInput}
                  autoCapitalize="none"
                  keyboardType="url"
                />
                <TouchableOpacity
                  style={[
                    styles.addLinkButton,
                    !meetingLinkInput.trim() && { opacity: 0.4 },
                  ]}
                  onPress={handleAddMeetingLink}
                  disabled={
                    !meetingLinkInput.trim() || addMeetingLink.isPending
                  }
                >
                  {addMeetingLink.isPending ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.addLinkButtonText}>Ajouter</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.waitingRow}>
                <Clock size={16} color={colors.textMuted} />
                <Text style={styles.waitingText}>
                  En attente du lien du tuteur...
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionsSection}>
          {/* Join Session */}
          {isOnline &&
            status === "SCHEDULED" &&
            session.meetingLink &&
            role !== "tutor" && (
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => Linking.openURL(session.meetingLink!)}
              >
                <Video size={20} color="#fff" />
                <Text style={styles.primaryButtonText}>
                  Rejoindre la séance
                </Text>
              </TouchableOpacity>
            )}

          {/* Pay Button */}
          {role === "parent" &&
            (status === "ACCEPTED" || status === "PENDING_PAYMENT") && (
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: "#8B5CF6" }]}
                onPress={() =>
                  router.push({
                    pathname: "/parent/profile/checkout",
                    params: { sessionId: session.id },
                  })
                }
              >
                <CheckCircle size={20} color="#fff" />
                <Text style={styles.primaryButtonText}>
                  Procéder au paiement
                </Text>
              </TouchableOpacity>
            )}

          {/* Complete Session */}
          {role === "tutor" &&
            status === "SCHEDULED" &&
            new Date() >= new Date(session.startTime) && (
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  { backgroundColor: colors.accent },
                ]}
                onPress={handleComplete}
                disabled={completeSession.isPending}
              >
                {completeSession.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <CheckCircle size={20} color="#fff" />
                    <Text style={styles.primaryButtonText}>
                      Terminer la séance
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}

          {/* Tutor Accept/Reject */}
          {role === "tutor" && status === "REQUESTED" && (
            <View style={styles.tutorActions}>
              <TouchableOpacity
                style={styles.rejectButton}
                onPress={handleReject}
                disabled={rejectSession.isPending}
              >
                <XCircle size={18} color="#EF4444" />
                <Text style={styles.rejectButtonText}>Refuser</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.acceptButton}
                onPress={handleAccept}
                disabled={acceptSession.isPending}
              >
                {acceptSession.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <CheckCircle size={18} color="#fff" />
                    <Text style={styles.acceptButtonText}>Accepter</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Cancel */}
          {canCancel && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancel}
            >
              <Ban size={16} color="#EF4444" />
              <Text style={styles.cancelButtonText}>Annuler la séance</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Confirmation Modal */}
      {confirmAction && (
        <Modal visible transparent animationType="fade">
          <Pressable
            style={styles.confirmOverlay}
            onPress={() => setConfirmAction(null)}
          >
            <Pressable
              style={styles.confirmCard}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.confirmIconCircle}>
                <Ban size={24} color="#EF4444" />
              </View>
              <Text style={styles.confirmTitle}>{confirmAction.title}</Text>
              <Text style={styles.confirmMessage}>{confirmAction.message}</Text>
              <View style={styles.confirmActions}>
                <TouchableOpacity
                  style={styles.confirmCancelBtn}
                  onPress={() => setConfirmAction(null)}
                >
                  <Text style={styles.confirmCancelText}>Non</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmDestructiveBtn}
                  onPress={async () => {
                    const action = confirmAction.onConfirm;
                    setConfirmAction(null);
                    await action();
                  }}
                >
                  <Text style={styles.confirmDestructiveText}>
                    {confirmAction.confirmLabel}
                  </Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {feedback && (
        <FeedbackModal
          visible={feedback.visible}
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },

    // Header
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
    },
    scrollContent: {
      paddingBottom: 40,
    },

    // Hero Card
    heroCard: {
      marginHorizontal: 20,
      borderRadius: 24,
      padding: 20,
      marginBottom: 20,
      overflow: "hidden",
    },
    heroDecorCircle1: {
      position: "absolute",
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: "rgba(255,255,255,0.1)",
      top: -30,
      right: -20,
    },
    heroDecorCircle2: {
      position: "absolute",
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: "rgba(255,255,255,0.08)",
      bottom: -20,
      left: 30,
    },
    heroTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 18,
    },
    statusChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "rgba(255,255,255,0.2)",
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 20,
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "#fff",
    },
    statusChipText: {
      color: "#fff",
      fontSize: 11,
      fontWeight: "700",
      fontFamily: FONTS.secondary,
    },
    modeChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(255,255,255,0.15)",
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
    },
    modeChipText: {
      color: "rgba(255,255,255,0.9)",
      fontSize: 10,
      fontWeight: "700",
    },
    heroBody: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    heroSubjectCircle: {
      width: 56,
      height: 56,
      borderRadius: 18,
      backgroundColor: "rgba(255,255,255,0.2)",
      justifyContent: "center",
      alignItems: "center",
    },
    heroSubjectInitial: {
      fontSize: 24,
      fontWeight: "800",
      color: "#fff",
      fontFamily: FONTS.fredoka,
    },
    heroTextBlock: {
      flex: 1,
    },
    heroSubjectName: {
      fontSize: 20,
      fontWeight: "700",
      color: "#fff",
      fontFamily: FONTS.fredoka,
      marginBottom: 2,
    },
    heroDate: {
      fontSize: 13,
      color: "rgba(255,255,255,0.85)",
      fontFamily: FONTS.secondary,
      textTransform: "capitalize",
    },
    heroTime: {
      fontSize: 12,
      color: "rgba(255,255,255,0.7)",
      fontFamily: FONTS.secondary,
      marginTop: 2,
    },

    // Info Grid
    infoGrid: {
      flexDirection: "row",
      paddingHorizontal: 20,
      gap: 10,
      marginBottom: 16,
    },
    infoTile: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 12,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    infoTileIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 8,
    },
    infoTileLabel: {
      fontSize: 10,
      fontWeight: "600",
      color: colors.textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 2,
    },
    infoTileValue: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textPrimary,
      fontFamily: FONTS.fredoka,
      textAlign: "center",
    },

    // Card
    card: {
      marginHorizontal: 20,
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    cardTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
      marginBottom: 12,
    },

    // Detail rows
    detailRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    detailLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    detailLabel: {
      fontSize: 14,
      color: colors.textSecondary,
      fontFamily: FONTS.secondary,
    },
    detailValue: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
      fontFamily: FONTS.secondary,
    },

    // Meeting link
    meetingLinkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      backgroundColor: "#10B98110",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "#10B98125",
    },
    meetingLinkIconBg: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: "#10B98115",
      justifyContent: "center",
      alignItems: "center",
    },
    meetingLinkText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: "#10B981",
      flex: 1,
      fontWeight: "600",
    },
    meetingLinkInput: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    meetingInput: {
      flex: 1,
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: colors.textPrimary,
      paddingVertical: 10,
    },
    addLinkButton: {
      backgroundColor: "#10B981",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
    },
    addLinkButtonText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      fontWeight: "700",
      color: "#fff",
    },
    waitingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 12,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
    },
    waitingText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textMuted,
      fontStyle: "italic",
    },

    // Actions
    actionsSection: {
      paddingHorizontal: 20,
      marginTop: 8,
      gap: 10,
    },
    primaryButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: "#10B981",
      paddingVertical: 16,
      borderRadius: 18,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 3,
    },
    primaryButtonText: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: "#fff",
      fontWeight: "600",
    },
    tutorActions: {
      flexDirection: "row",
      gap: 12,
    },
    acceptButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: "#10B981",
      paddingVertical: 14,
      borderRadius: 16,
    },
    acceptButtonText: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "700",
      color: "#fff",
    },
    rejectButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: "#FEF2F2",
      paddingVertical: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: "#FECACA",
    },
    rejectButtonText: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "700",
      color: "#EF4444",
    },
    cancelButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 14,
      borderRadius: 16,
      backgroundColor: "#FEF2F2",
      borderWidth: 1,
      borderColor: "#FECACA",
    },
    cancelButtonText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "600",
      color: "#EF4444",
    },

    // Confirm modal
    confirmOverlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    confirmCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 28,
      width: "100%",
      alignItems: "center",
    },
    confirmIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: "#FEF2F2",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
    },
    confirmTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 8,
    },
    confirmMessage: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      marginBottom: 24,
      lineHeight: 20,
    },
    confirmActions: {
      flexDirection: "row",
      gap: 12,
      width: "100%",
    },
    confirmCancelBtn: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: 14,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    confirmCancelText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    confirmDestructiveBtn: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: 14,
      backgroundColor: "#EF4444",
      alignItems: "center",
    },
    confirmDestructiveText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "700",
      color: "#fff",
    },
  });
