import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
  Image,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import {
  ArrowLeft,
  Lock,
  Globe,
  Moon,
  Bell,
  Shield,
  Eye,
  EyeOff,
  HelpCircle,
  Camera,
  Edit,
  Save,
  Settings,
  Calendar,
  MessageSquare,
  ChevronRight,
} from "lucide-react-native";

import { FeedbackModal, BottomSheet } from "@/components/ui";
import { FONTS } from "@/config/fonts";
import { useAppSelector } from "@/store/hooks";
import { useChangePassword, resolveAvatarUrl } from "@/hooks/api/auth";
import { useMyTutorProfile, useUploadTutorAvatar } from "@/hooks/api/tutors";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

export default function TutorSettingsScreen() {
  const router = useRouter();
  const user = useAppSelector((state) => state.auth.user);
  const { colors, colorScheme, setTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data: tutorProfile } = useMyTutorProfile();
  const changePasswordMutation = useChangePassword();
  const uploadAvatar = useUploadTutorAvatar();

  const resolvedAvatar = resolveAvatarUrl(tutorProfile?.avatarUrl) || "";
  const [avatarUri, setAvatarUri] = useState("");

  // Security BottomSheet
  const [securitySheetVisible, setSecuritySheetVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Notification prefs
  const [sessionReminders, setSessionReminders] = useState(true);
  const [sessionConfirmations, setSessionConfirmations] = useState(true);
  const [sessionCancellations, setSessionCancellations] = useState(true);
  const [messageNotifs, setMessageNotifs] = useState(true);

  // Privacy
  const [publicProfile, setPublicProfile] = useState(true);
  const [dataSharing, setDataSharing] = useState(false);

  const [feedback, setFeedback] = useState<{
    visible: boolean;
    type: "error" | "success" | "info" | "warning";
    title: string;
    message: string;
  } | null>(null);
  const showFeedback = (
    type: "error" | "success" | "info" | "warning",
    title: string,
    message: string,
  ) => setFeedback({ visible: true, type, title, message });
  const closeFeedback = () => setFeedback(null);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      showFeedback(
        "error",
        "Permission refusée",
        "Nous avons besoin de l'accès à la galerie.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      setAvatarUri(asset.uri);
      const fileName = asset.uri.split("/").pop() ?? "avatar.jpg";
      try {
        await uploadAvatar.mutateAsync({ uri: asset.uri, fileName });
      } catch (err) {
        console.error("[tutor avatar upload]", err);
        setAvatarUri("");
        showFeedback(
          "error",
          "Erreur",
          "Impossible de mettre à jour la photo.",
        );
      }
    }
  };

  const openSecuritySheet = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setSecuritySheetVisible(true);
  };

  const handleSavePassword = async () => {
    if (!currentPassword || !newPassword) {
      showFeedback("error", "Erreur", "Veuillez remplir tous les champs.");
      return;
    }
    if (newPassword.length < 8) {
      showFeedback(
        "error",
        "Erreur",
        "Le mot de passe doit contenir au moins 8 caractères.",
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      showFeedback(
        "error",
        "Erreur",
        "Les mots de passe ne correspondent pas.",
      );
      return;
    }
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      showFeedback("success", "Succès", "Mot de passe mis à jour.");
      setSecuritySheetVisible(false);
    } catch (error) {
      showFeedback(
        "error",
        "Erreur",
        error instanceof Error
          ? error.message
          : "Impossible de modifier le mot de passe.",
      );
    }
  };

  const switchProps = (value: boolean, onChange: (v: boolean) => void) => ({
    value,
    onValueChange: onChange,
    trackColor: { false: colors.switchTrack, true: colors.switchTrackActive },
    thumbColor: "white" as const,
  });

  return (
    <SafeAreaView style={styles.container}>
      {/* Decorative blob */}
      <View style={styles.purpleBlob} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Paramètres</Text>
        <View style={styles.headerRight}>
          <Settings size={16} color={colors.accent} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* User Card */}
        <View style={styles.userCard}>
          <View style={styles.userCardHeader}>
            <View style={styles.userInfo}>
              <View style={styles.avatarContainer}>
                {avatarUri || resolvedAvatar ? (
                  <Image
                    source={{ uri: avatarUri || resolvedAvatar }}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={[styles.avatar, styles.avatarPlaceholder]}>
                    <Text style={styles.avatarInitial}>
                      {(user?.name || "T").charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <TouchableOpacity
                  style={styles.cameraButton}
                  onPress={pickImage}
                  disabled={uploadAvatar.isPending}
                >
                  {uploadAvatar.isPending ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Camera size={14} color="white" />
                  )}
                </TouchableOpacity>
              </View>
              <View>
                <Text style={styles.userName}>{user?.name || "Tuteur"}</Text>
                <Text style={styles.userEmail}>{user?.email || ""}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Sections */}
        <View style={styles.sectionsContainer}>
          {/* Sécurité */}
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={openSecuritySheet}
            >
              <View style={styles.sectionTitleContainer}>
                <Lock size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Sécurité</Text>
              </View>
              <Edit size={16} color={colors.textMuted} />
            </TouchableOpacity>
            <View style={styles.securityDisplay}>
              <Text style={styles.securityLabel}>Mot de passe</Text>
              <Text style={styles.securityValue}>••••••••</Text>
            </View>
          </View>

          {/* Préférences */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <Globe size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Préférences</Text>
              </View>
            </View>

            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <Moon size={16} color={colors.textSecondary} />
                <Text style={styles.preferenceLabel}>Thème</Text>
              </View>
            </View>
            <View style={styles.themeSelector}>
              {[
                { value: "light" as const, label: "Clair" },
                { value: "dark" as const, label: "Sombre" },
                { value: "system" as const, label: "Système" },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.themeOption,
                    colorScheme === opt.value && styles.themeOptionActive,
                  ]}
                  onPress={() => setTheme(opt.value)}
                >
                  <Text
                    style={[
                      styles.themeOptionText,
                      colorScheme === opt.value && styles.themeOptionTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <Globe size={16} color={colors.textSecondary} />
                <Text style={styles.preferenceLabel}>Langue</Text>
              </View>
              <Text style={styles.preferenceValue}>Français</Text>
            </View>
          </View>

          {/* Notifications */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <Bell size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Notifications</Text>
              </View>
            </View>

            <Text style={styles.notifGroupLabel}>Sessions</Text>
            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <Calendar size={14} color={colors.accent} />
                <Text style={styles.preferenceLabel}>Rappels</Text>
              </View>
              <Switch {...switchProps(sessionReminders, setSessionReminders)} />
            </View>
            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <Calendar size={14} color={colors.accent} />
                <Text style={styles.preferenceLabel}>Confirmations</Text>
              </View>
              <Switch
                {...switchProps(sessionConfirmations, setSessionConfirmations)}
              />
            </View>
            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <Calendar size={14} color={colors.accent} />
                <Text style={styles.preferenceLabel}>Annulations</Text>
              </View>
              <Switch
                {...switchProps(sessionCancellations, setSessionCancellations)}
              />
            </View>

            <Text style={styles.notifGroupLabel}>Messages</Text>
            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <MessageSquare size={14} color="#10B981" />
                <Text style={styles.preferenceLabel}>Nouveaux messages</Text>
              </View>
              <Switch {...switchProps(messageNotifs, setMessageNotifs)} />
            </View>
          </View>

          {/* Confidentialité */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <Shield size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Confidentialité</Text>
              </View>
            </View>

            <View style={styles.preferenceRow}>
              <Text style={styles.preferenceLabel}>Profil public</Text>
              <Switch {...switchProps(publicProfile, setPublicProfile)} />
            </View>
            <View style={styles.preferenceRow}>
              <Text style={styles.preferenceLabel}>Partage de données</Text>
              <Switch {...switchProps(dataSharing, setDataSharing)} />
            </View>
          </View>

          {/* Aide */}
          <TouchableOpacity style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <HelpCircle size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Aide & support</Text>
              </View>
              <ChevronRight size={16} color={colors.textMuted} />
            </View>
          </TouchableOpacity>
        </View>

        <Text style={styles.versionText}>Version 1.0.0</Text>
      </ScrollView>

      {/* Security BottomSheet */}
      <BottomSheet
        visible={securitySheetVisible}
        onClose={() => setSecuritySheetVisible(false)}
        title="Modifier le mot de passe"
        footer={
          <>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setSecuritySheetVisible(false)}
            >
              <Text style={styles.cancelButtonText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.saveButton,
                changePasswordMutation.isPending && styles.buttonLoading,
              ]}
              onPress={handleSavePassword}
              disabled={changePasswordMutation.isPending}
            >
              {changePasswordMutation.isPending ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <>
                  <Save size={16} color="white" />
                  <Text style={styles.saveButtonText}>Enregistrer</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        }
      >
        <View style={styles.sheetContent}>
          <View style={styles.sheetInputGroup}>
            <Text style={styles.inputLabel}>Mot de passe actuel</Text>
            <View style={styles.passwordInput}>
              <TextInput
                style={styles.input}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry={!showCurrentPassword}
                placeholder="Mot de passe actuel"
                placeholderTextColor={colors.textMuted}
              />
              <TouchableOpacity
                onPress={() => setShowCurrentPassword(!showCurrentPassword)}
              >
                {showCurrentPassword ? (
                  <EyeOff size={20} color={colors.textMuted} />
                ) : (
                  <Eye size={20} color={colors.textMuted} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.sheetInputGroup}>
            <Text style={styles.inputLabel}>Nouveau mot de passe</Text>
            <View style={styles.passwordInput}>
              <TextInput
                style={styles.input}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNewPassword}
                placeholder="Nouveau mot de passe"
                placeholderTextColor={colors.textMuted}
              />
              <TouchableOpacity
                onPress={() => setShowNewPassword(!showNewPassword)}
              >
                {showNewPassword ? (
                  <EyeOff size={20} color={colors.textMuted} />
                ) : (
                  <Eye size={20} color={colors.textMuted} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.sheetInputGroup}>
            <Text style={styles.inputLabel}>Confirmer le mot de passe</Text>
            <View style={styles.passwordInput}>
              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                placeholder="Confirmer le mot de passe"
                placeholderTextColor={colors.textMuted}
              />
            </View>
          </View>
        </View>
      </BottomSheet>

      {feedback && (
        <FeedbackModal
          visible={feedback.visible}
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          onDismiss={closeFeedback}
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
      position: "relative",
    },
    purpleBlob: {
      position: "absolute",
      width: 300,
      height: 300,
      borderRadius: 150,
      backgroundColor: colors.accent,
      top: -100,
      right: -100,
      opacity: 0.1,
      zIndex: 0,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 16,
      zIndex: 1,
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
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
    },
    headerRight: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
    },
    scrollContent: {
      paddingHorizontal: 20,
      paddingBottom: 40,
      zIndex: 1,
    },

    // User card
    userCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    userCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    userInfo: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    avatarContainer: {
      position: "relative",
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 16,
    },
    avatarPlaceholder: {
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
    },
    avatarInitial: {
      fontFamily: FONTS.fredoka,
      fontSize: 22,
      fontWeight: "600",
      color: "white",
    },
    cameraButton: {
      position: "absolute",
      bottom: 0,
      right: 0,
      width: 22,
      height: 22,
      borderRadius: 6,
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 2,
      borderColor: colors.surfaceSecondary,
    },
    userName: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    userEmail: {
      fontSize: 12,
      color: colors.textSecondary,
    },

    // Sections
    sectionsContainer: {
      gap: 12,
    },
    section: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    sectionTitleContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    securityDisplay: {
      paddingVertical: 4,
    },
    securityLabel: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 4,
    },
    securityValue: {
      fontSize: 14,
      color: colors.textPrimary,
      letterSpacing: 2,
    },
    preferenceRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
    },
    preferenceLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    preferenceLabel: {
      fontSize: 14,
      color: colors.textPrimary,
    },
    preferenceValue: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    notifGroupLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginTop: 8,
      marginBottom: 2,
    },
    themeSelector: {
      flexDirection: "row",
      gap: 8,
      marginTop: 4,
    },
    themeOption: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    themeOptionActive: {
      backgroundColor: colors.accent,
    },
    themeOptionText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    themeOptionTextActive: {
      color: "white",
    },
    versionText: {
      fontSize: 12,
      color: colors.textMuted,
      textAlign: "center",
      marginTop: 24,
    },

    // BottomSheet
    sheetContent: {
      gap: 16,
    },
    sheetInputGroup: {
      gap: 8,
    },
    inputLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    passwordInput: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    input: {
      flex: 1,
      fontSize: 14,
      color: colors.textPrimary,
      paddingVertical: 12,
    },
    saveButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.accent,
      borderRadius: 30,
      padding: 12,
    },
    buttonLoading: {
      opacity: 0.7,
    },
    saveButtonText: {
      fontSize: 14,
      fontWeight: "600",
      color: "white",
    },
    cancelButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 30,
      padding: 12,
    },
    cancelButtonText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textSecondary,
    },
  });
