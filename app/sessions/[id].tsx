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
} from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import {
  useSession,
  useAcceptSession,
  useRejectSession,
  useCancelSession,
  useAddMeetingLink,
} from "@/hooks/api/sessions";
import { useAppSelector } from "@/store/hooks";
import { FeedbackModal } from "@/components/ui";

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
          <ActivityIndicator size="large" color={colors.primary} />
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

  const statusConfig: Record<
    string,
    { label: string; color: string; bg: string }
  > = {
    REQUESTED: {
      label: "En attente du tuteur",
      color: "#F59E0B",
      bg: "#F59E0B20",
    },
    ACCEPTED: {
      label: "En attente de paiement",
      color: "#8B5CF6",
      bg: "#8B5CF620",
    },
    PENDING_PAYMENT: {
      label: "Paiement en cours",
      color: "#6366F1",
      bg: "#6366F120",
    },
    SCHEDULED: { label: "Programmée", color: "#10B981", bg: "#10B98120" },
    COMPLETED: { label: "Terminée", color: "#6B7280", bg: "#6B728020" },
    CANCELLED: { label: "Annulée", color: "#EF4444", bg: "#EF444420" },
    REJECTED: { label: "Refusée", color: "#EF4444", bg: "#EF444420" },
  };
  const badge = statusConfig[status] ?? statusConfig.REQUESTED;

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

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Détails de la séance</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Status Badge */}
        <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: badge.color }]} />
          <Text style={[styles.statusText, { color: badge.color }]}>
            {badge.label}
          </Text>
        </View>

        {/* Info Card */}
        <View style={styles.card}>
          <InfoRow
            icon={<User size={18} color="#8B5CF6" />}
            label={role === "tutor" ? "Élève" : "Tuteur"}
            value={role === "tutor" ? childName : tutorName}
            colors={colors}
          />
          <InfoRow
            icon={<Calendar size={18} color="#F59E0B" />}
            label="Date"
            value={dateLabel}
            colors={colors}
          />
          <InfoRow
            icon={<Clock size={18} color="#10B981" />}
            label="Horaire"
            value={timeLabel}
            colors={colors}
          />
          <InfoRow
            icon={
              isOnline ? (
                <Video size={18} color="#6366F1" />
              ) : (
                <Home size={18} color="#6366F1" />
              )
            }
            label="Mode"
            value={isOnline ? "En ligne" : "En personne"}
            colors={colors}
          />
          {subjectName && (
            <InfoRow
              icon={<BookOpen size={18} color="#EF4444" />}
              label="Matière"
              value={subjectName}
              colors={colors}
            />
          )}
          <InfoRow
            icon={<Text style={{ fontSize: 16 }}>💰</Text>}
            label="Prix"
            value={`${session.price?.toFixed(2) ?? "0.00"} €`}
            colors={colors}
          />
        </View>

        {/* Meeting Link Section */}
        {isOnline && status === "SCHEDULED" && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Lien de réunion</Text>
            {session.meetingLink ? (
              <TouchableOpacity
                style={styles.meetingLinkRow}
                onPress={() => Linking.openURL(session.meetingLink!)}
              >
                <ExternalLink size={18} color="#10B981" />
                <Text style={styles.meetingLinkText} numberOfLines={1}>
                  {session.meetingLink}
                </Text>
              </TouchableOpacity>
            ) : role === "tutor" ? (
              <View style={styles.meetingLinkInput}>
                <Link2 size={18} color={colors.textSecondary} />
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
                    !meetingLinkInput.trim() && styles.addLinkButtonDisabled,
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
              <Text style={styles.waitingText}>
                En attente du lien de réunion du tuteur...
              </Text>
            )}
          </View>
        )}

        {/* Join Session Button (parent/child with link) */}
        {isOnline &&
          status === "SCHEDULED" &&
          session.meetingLink &&
          role !== "tutor" && (
            <TouchableOpacity
              style={styles.joinButton}
              onPress={() => Linking.openURL(session.meetingLink!)}
            >
              <Video size={20} color="#fff" />
              <Text style={styles.joinButtonText}>Rejoindre la séance</Text>
            </TouchableOpacity>
          )}

        {/* Pay Button (parent, accepted status) */}
        {role === "parent" && status === "ACCEPTED" && (
          <TouchableOpacity
            style={styles.payButton}
            onPress={() =>
              router.push({
                pathname: "/parent/profile/checkout",
                params: { sessionId: session.id },
              })
            }
          >
            <CheckCircle size={20} color="#fff" />
            <Text style={styles.payButtonText}>Procéder au paiement</Text>
          </TouchableOpacity>
        )}

        {/* Tutor Accept/Reject (requested status) */}
        {role === "tutor" && status === "REQUESTED" && (
          <View style={styles.tutorActions}>
            <TouchableOpacity
              style={styles.rejectButton}
              onPress={handleReject}
              disabled={rejectSession.isPending}
            >
              <XCircle size={20} color="#EF4444" />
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
                  <CheckCircle size={20} color="#fff" />
                  <Text style={styles.acceptButtonText}>Accepter</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Cancel Button */}
        {canCancel && (
          <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
            <Ban size={18} color="#EF4444" />
            <Text style={styles.cancelButtonText}>Annuler la séance</Text>
          </TouchableOpacity>
        )}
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

function InfoRow({
  icon,
  label,
  value,
  colors,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  colors: ThemeColors;
}) {
  return (
    <View style={infoRowStyles(colors).row}>
      <View style={infoRowStyles(colors).iconContainer}>{icon}</View>
      <View style={infoRowStyles(colors).textContainer}>
        <Text style={infoRowStyles(colors).label}>{label}</Text>
        <Text style={infoRowStyles(colors).value}>{value}</Text>
      </View>
    </View>
  );
}

const infoRowStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.inputBorder,
    },
    iconContainer: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.input,
      justifyContent: "center",
      alignItems: "center",
    },
    textContainer: { flex: 1 },
    label: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.textSecondary,
    },
    value: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },
  });

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.card,
      justifyContent: "center",
      alignItems: "center",
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
    },
    scrollContent: {
      padding: 20,
      paddingBottom: 40,
    },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      marginBottom: 20,
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    statusText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "600",
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 16,
      marginBottom: 16,
    },
    sectionTitle: {
      fontFamily: FONTS.secondary,
      fontSize: 16,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 12,
    },
    meetingLinkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      backgroundColor: "#10B98115",
      borderRadius: 12,
    },
    meetingLinkText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: "#10B981",
      flex: 1,
    },
    meetingLinkInput: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.input,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 4,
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
      borderRadius: 8,
    },
    addLinkButtonDisabled: {
      opacity: 0.5,
    },
    addLinkButtonText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      fontWeight: "600",
      color: "#fff",
    },
    waitingText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: colors.textSecondary,
      fontStyle: "italic",
    },
    joinButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: "#10B981",
      paddingVertical: 16,
      borderRadius: 16,
      marginBottom: 16,
    },
    joinButtonText: {
      fontFamily: FONTS.fredoka,
      fontSize: 17,
      color: "#fff",
      fontWeight: "600",
    },
    payButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: "#8B5CF6",
      paddingVertical: 16,
      borderRadius: 16,
      marginBottom: 16,
    },
    payButtonText: {
      fontFamily: FONTS.fredoka,
      fontSize: 17,
      color: "#fff",
      fontWeight: "600",
    },
    tutorActions: {
      flexDirection: "row",
      gap: 12,
      marginBottom: 16,
    },
    acceptButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: "#10B981",
      paddingVertical: 14,
      borderRadius: 14,
    },
    acceptButtonText: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: "#fff",
    },
    rejectButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: "#EF444420",
      paddingVertical: 14,
      borderRadius: 14,
    },
    rejectButtonText: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: "#EF4444",
    },
    cancelButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "#EF444440",
      marginTop: 8,
    },
    cancelButtonText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "500",
      color: "#EF4444",
    },
    confirmOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    confirmCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 24,
      width: "100%",
      alignItems: "center",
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
      marginBottom: 20,
    },
    confirmActions: {
      flexDirection: "row",
      gap: 12,
      width: "100%",
    },
    confirmCancelBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: colors.input,
      alignItems: "center",
    },
    confirmCancelText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    confirmDestructiveBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: "#EF4444",
      alignItems: "center",
    },
    confirmDestructiveText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "600",
      color: "#fff",
    },
  });
