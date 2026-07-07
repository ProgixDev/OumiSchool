import React, { useState, useEffect, useRef, useMemo } from "react";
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
import * as Haptics from "expo-haptics";
import {
  ArrowLeft,
  User,
  Lock,
  Globe,
  Moon,
  Save,
  Bell,
  Shield,
  Users,
  CreditCard,
  HelpCircle,
  Clock,
  Camera,
  Edit,
  Settings,
  Sparkles,
  ChevronRight,
  Calendar,
  MessageSquare,
} from "lucide-react-native";

import { FeedbackModal, BottomSheet } from "@/components/ui";
import { FONTS } from "@/config/fonts";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { saveUserUpdate } from "@/store/slices/authSlice";
import { useUpdateProfile, useChangePassword } from "@/hooks/api/auth";
import {
  useParentMe,
  useUploadAvatar,
  useUpdateParentProfile,
  useChildren,
} from "@/hooks/api/parent";
import { useCurrentSubscription } from "@/hooks/api/subscriptions";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

const TIMEZONE_OPTIONS = [
  { label: "Paris (UTC+1)", value: "Europe/Paris" },
  { label: "UTC", value: "UTC" },
  { label: "New York (UTC-5)", value: "America/New_York" },
  { label: "Los Angeles (UTC-8)", value: "America/Los_Angeles" },
  { label: "Casablanca (UTC+1)", value: "Africa/Casablanca" },
  { label: "Dubai (UTC+4)", value: "Asia/Dubai" },
] as const;

export default function ParentSettingsScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const { data: children = [] } = useChildren();
  const { colors, colorScheme, setTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data: parentProfile } = useParentMe();
  const { data: subscription } = useCurrentSubscription();
  const updateProfile = useUpdateProfile();
  const changePasswordMutation = useChangePassword();
  const uploadAvatar = useUploadAvatar();
  const updateParentProfile = useUpdateParentProfile();

  const [profileSheetVisible, setProfileSheetVisible] = useState(false);
  const [securitySheetVisible, setSecuritySheetVisible] = useState(false);
  const resolvedAvatar = user?.avatar || parentProfile?.avatarUrl || "";
  const [avatarUri, setAvatarUri] = useState(resolvedAvatar);
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phoneNumber || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [sessionReminders, setSessionReminders] = useState(true);
  const [sessionConfirmations, setSessionConfirmations] = useState(true);
  const [sessionCancellations, setSessionCancellations] = useState(true);
  const [messages, setMessages] = useState(true);
  const [payments, setPayments] = useState(true);
  const [dataSharing, setDataSharing] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const timezone = parentProfile?.timezone ?? "Europe/Paris";
  const [timezoneSheetVisible, setTimezoneSheetVisible] = useState(false);

  const [feedback, setFeedback] = useState<{
    visible: boolean;
    type: "error" | "success" | "info" | "warning";
    title: string;
    message: string;
    primaryLabel?: string;
    onPrimaryPress?: () => void;
  } | null>(null);

  const showFeedback = (
    type: "error" | "success" | "info" | "warning",
    title: string,
    message: string,
    opts?: { primaryLabel?: string; onPrimaryPress?: () => void },
  ) => {
    setFeedback({ visible: true, type, title, message, ...opts });
  };
  const closeFeedback = () => setFeedback(null);

  const notifPrefsInitialized = useRef(false);

  // Initialize notification/privacy toggles from API data once loaded
  useEffect(() => {
    if (parentProfile && !notifPrefsInitialized.current) {
      notifPrefsInitialized.current = true;
      if (parentProfile.avatarUrl && !avatarUri) {
        setAvatarUri(parentProfile.avatarUrl);
      }
      const np = parentProfile.notificationPreferences as Record<
        string,
        boolean
      > | null;
      if (np) {
        if (np.sessionReminders !== undefined)
          setSessionReminders(np.sessionReminders);
        if (np.sessionConfirmations !== undefined)
          setSessionConfirmations(np.sessionConfirmations);
        if (np.sessionCancellations !== undefined)
          setSessionCancellations(np.sessionCancellations);
        if (np.messages !== undefined) setMessages(np.messages);
        if (np.payments !== undefined) setPayments(np.payments);
      }
      const ps = parentProfile.privacySettings as Record<
        string,
        boolean
      > | null;
      if (ps) {
        if (ps.dataSharing !== undefined) setDataSharing(ps.dataSharing);
        if (ps.analytics !== undefined) setAnalytics(ps.analytics);
      }
    }
  }, [parentProfile, avatarUri]);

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
        console.error("[avatar upload]", err);
        showFeedback(
          "error",
          "Erreur",
          err instanceof Error
            ? err.message
            : "Impossible de mettre à jour la photo de profil",
        );
      }
    }
  };

  const handleSaveProfile = async () => {
    const nameParts = name.trim().split(" ");
    const firstName = nameParts[0] ?? "";
    const lastName = nameParts.slice(1).join(" ") || firstName;
    try {
      await updateProfile.mutateAsync({ firstName, lastName, phone });
      dispatch(
        saveUserUpdate({
          name,
          email,
          phoneNumber: phone,
          avatar: avatarUri,
        }) as any,
      );
      setProfileSheetVisible(false);
      showFeedback("success", "Succès", "Profil mis à jour");
    } catch (err) {
      showFeedback(
        "error",
        "Erreur",
        err instanceof Error
          ? err.message
          : "Impossible de mettre à jour le profil",
      );
    }
  };

  const openProfileSheet = () => {
    setName(user?.name || "");
    setEmail(user?.email || "");
    setPhone(user?.phoneNumber || "");
    setAvatarUri(user?.avatar || "");
    setProfileSheetVisible(true);
  };

  const closeProfileSheet = () => {
    setName(user?.name || "");
    setEmail(user?.email || "");
    setPhone(user?.phoneNumber || "");
    setAvatarUri(user?.avatar || "");
    setProfileSheetVisible(false);
  };

  const openSecuritySheet = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setSecuritySheetVisible(true);
  };

  const closeSecuritySheet = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setSecuritySheetVisible(false);
  };

  const handleTimezoneSelect = (value: string) => {
    Haptics.selectionAsync();
    updateParentProfile.mutate(
      { timezone: value },
      {
        onSuccess: () => {
          setTimezoneSheetVisible(false);
          showFeedback(
            "success",
            "Fuseau horaire mis à jour",
            "Votre fuseau horaire a été enregistré.",
          );
        },
        onError: () => {
          showFeedback(
            "error",
            "Erreur",
            "Impossible de mettre à jour le fuseau horaire.",
          );
        },
      },
    );
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      showFeedback("error", "Erreur", "Veuillez remplir tous les champs");
      return;
    }
    if (newPassword !== confirmPassword) {
      showFeedback("error", "Erreur", "Les mots de passe ne correspondent pas");
      return;
    }
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      showFeedback("success", "Succès", "Mot de passe modifié");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSecuritySheetVisible(false);
    } catch (err) {
      showFeedback(
        "error",
        "Erreur",
        err instanceof Error
          ? err.message
          : "Impossible de changer le mot de passe",
      );
    }
  };

  const handleNotifToggle = (
    key: string,
    value: boolean,
    setter: (v: boolean) => void,
  ) => {
    setter(value);
    const currentPrefs =
      (parentProfile?.notificationPreferences as Record<string, unknown>) ?? {};
    updateParentProfile.mutate({
      notificationPreferences: { ...currentPrefs, [key]: value },
    });
  };

  const handlePrivacyToggle = (
    key: string,
    value: boolean,
    setter: (v: boolean) => void,
  ) => {
    setter(value);
    const currentSettings =
      (parentProfile?.privacySettings as Record<string, unknown>) ?? {};
    updateParentProfile.mutate({
      privacySettings: { ...currentSettings, [key]: value },
    });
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
        <Text style={styles.headerTitle}>Paramètres</Text>
        <View style={styles.headerRight}>
          <Settings size={20} color={colors.accent} />
        </View>
      </View>

      {/* Boule violette décorative */}
      <View style={styles.purpleBlob} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Carte utilisateur */}
        <View style={styles.userCard}>
          <View style={styles.userCardHeader}>
            <View style={styles.userInfo}>
              <View style={styles.avatarContainer}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatar} />
                ) : (
                  <View
                    style={[
                      styles.avatar,
                      {
                        backgroundColor: colors.accent,
                        justifyContent: "center",
                        alignItems: "center",
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: FONTS.fredoka,
                        fontSize: 22,
                        fontWeight: "600",
                        color: "white",
                      }}
                    >
                      {(user?.name || "U").charAt(0).toUpperCase()}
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
                <Text style={styles.userName}>
                  {user?.name || "Utilisateur"}
                </Text>
                <Text style={styles.userEmail}>
                  {user?.email || "email@example.com"}
                </Text>
              </View>
            </View>
            <View style={styles.userBadge}>
              <Sparkles size={12} color={colors.accent} />
              <Text style={styles.userBadgeText}>
                {children.length} enfant{children.length > 1 ? "s" : ""}
              </Text>
            </View>
          </View>
        </View>

        {/* Sections */}
        <View style={styles.sectionsContainer}>
          {/* Profil */}
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={openProfileSheet}
            >
              <View style={styles.sectionTitleContainer}>
                <User size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Profil</Text>
              </View>
              <Edit size={16} color={colors.textMuted} />
            </TouchableOpacity>

            <View style={styles.profileDisplay}>
              <Text style={styles.profileName}>{user?.name || ""}</Text>
              <Text style={styles.profileEmail}>{user?.email || ""}</Text>
              {user?.phoneNumber ? (
                <Text style={styles.profilePhone}>{user.phoneNumber}</Text>
              ) : null}
            </View>
          </View>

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

            <TouchableOpacity
              style={styles.preferenceRow}
              onPress={() => setTimezoneSheetVisible(true)}
              activeOpacity={0.7}
            >
              <View style={styles.preferenceLeft}>
                <Clock size={16} color={colors.textSecondary} />
                <Text style={styles.preferenceLabel}>Fuseau horaire</Text>
              </View>
              <View style={styles.preferenceLeft}>
                <Text style={styles.preferenceValue}>{timezone}</Text>
                <ChevronRight size={14} color={colors.textMuted} />
              </View>
            </TouchableOpacity>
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
              <Switch
                value={sessionReminders}
                onValueChange={(v) =>
                  handleNotifToggle("sessionReminders", v, setSessionReminders)
                }
                trackColor={{
                  false: colors.switchTrack,
                  true: colors.switchTrackActive,
                }}
                thumbColor="white"
              />
            </View>
            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <Calendar size={14} color={colors.accent} />
                <Text style={styles.preferenceLabel}>Confirmations</Text>
              </View>
              <Switch
                value={sessionConfirmations}
                onValueChange={(v) =>
                  handleNotifToggle(
                    "sessionConfirmations",
                    v,
                    setSessionConfirmations,
                  )
                }
                trackColor={{
                  false: colors.switchTrack,
                  true: colors.switchTrackActive,
                }}
                thumbColor="white"
              />
            </View>
            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <Calendar size={14} color={colors.accent} />
                <Text style={styles.preferenceLabel}>Annulations</Text>
              </View>
              <Switch
                value={sessionCancellations}
                onValueChange={(v) =>
                  handleNotifToggle(
                    "sessionCancellations",
                    v,
                    setSessionCancellations,
                  )
                }
                trackColor={{
                  false: colors.switchTrack,
                  true: colors.switchTrackActive,
                }}
                thumbColor="white"
              />
            </View>

            <Text style={styles.notifGroupLabel}>Messages</Text>
            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <MessageSquare size={14} color="#10B981" />
                <Text style={styles.preferenceLabel}>Nouveaux messages</Text>
              </View>
              <Switch
                value={messages}
                onValueChange={(v) =>
                  handleNotifToggle("messages", v, setMessages)
                }
                trackColor={{
                  false: colors.switchTrack,
                  true: colors.switchTrackActive,
                }}
                thumbColor="white"
              />
            </View>

            <Text style={styles.notifGroupLabel}>Paiements</Text>
            <View style={styles.preferenceRow}>
              <View style={styles.preferenceLeft}>
                <CreditCard size={14} color="#8B5CF6" />
                <Text style={styles.preferenceLabel}>
                  Confirmations de paiement
                </Text>
              </View>
              <Switch
                value={payments}
                onValueChange={(v) =>
                  handleNotifToggle("payments", v, setPayments)
                }
                trackColor={{
                  false: colors.switchTrack,
                  true: colors.switchTrackActive,
                }}
                thumbColor="white"
              />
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
              <Text style={styles.preferenceLabel}>Partage de données</Text>
              <Switch
                value={dataSharing}
                onValueChange={(v) =>
                  handlePrivacyToggle("dataSharing", v, setDataSharing)
                }
                trackColor={{
                  false: colors.switchTrack,
                  true: colors.switchTrackActive,
                }}
                thumbColor="white"
              />
            </View>

            <View style={styles.preferenceRow}>
              <Text style={styles.preferenceLabel}>Suivi analytique</Text>
              <Switch
                value={analytics}
                onValueChange={(v) =>
                  handlePrivacyToggle("analytics", v, setAnalytics)
                }
                trackColor={{
                  false: colors.switchTrack,
                  true: colors.switchTrackActive,
                }}
                thumbColor="white"
              />
            </View>
          </View>

          {/* Enfants */}
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={() => router.push("/(tabs)/children-tab")}
            >
              <View style={styles.sectionTitleContainer}>
                <Users size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Enfants</Text>
              </View>
              <ChevronRight size={16} color={colors.textMuted} />
            </TouchableOpacity>

            {children.length > 0 ? (
              children.map((child) => (
                <TouchableOpacity
                  key={child.id}
                  style={styles.childRow}
                  onPress={() =>
                    router.push(`/parent/child/details?id=${child.id}`)
                  }
                >
                  <Text style={styles.childName}>{child.name}</Text>
                  <Text style={styles.childGrade}>{child.grade}</Text>
                </TouchableOpacity>
              ))
            ) : (
              <Text style={styles.emptyText}>Aucun enfant</Text>
            )}
          </View>

          {/* Abonnement */}
          <TouchableOpacity
            style={styles.section}
            onPress={() => router.push("/parent/profile/subscription")}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <CreditCard size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Abonnement</Text>
              </View>
              <ChevronRight size={16} color={colors.textMuted} />
            </View>
            <Text style={styles.subscriptionText}>
              {subscription?.plan
                ? `${subscription.plan.name} \u2022 ${subscription.plan.price}\u20AC/mois`
                : "Aucun abonnement"}
            </Text>
          </TouchableOpacity>

          {/* Aide */}
          <TouchableOpacity
            style={styles.section}
            onPress={() => router.push("/parent/profile/help")}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <HelpCircle size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Aide & support</Text>
              </View>
              <ChevronRight size={16} color={colors.textMuted} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Version */}
        <Text style={styles.versionText}>Version 1.0.0</Text>
      </ScrollView>

      {/* Profile Edit BottomSheet */}
      <BottomSheet
        visible={profileSheetVisible}
        onClose={closeProfileSheet}
        title="Modifier le profil"
        footer={
          <>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={closeProfileSheet}
            >
              <Text style={styles.cancelButtonText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.saveButton,
                updateProfile.isPending && styles.buttonLoading,
              ]}
              onPress={handleSaveProfile}
              disabled={updateProfile.isPending}
            >
              {updateProfile.isPending ? (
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
        <View style={styles.editForm}>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Nom"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="Téléphone"
            keyboardType="phone-pad"
            placeholderTextColor={colors.textMuted}
          />
          <TouchableOpacity
            style={styles.avatarPickerButton}
            onPress={pickImage}
            disabled={uploadAvatar.isPending}
          >
            {uploadAvatar.isPending ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <>
                <Camera size={16} color={colors.accent} />
                <Text style={styles.avatarPickerText}>
                  Changer la photo de profil
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheet>

      {/* Security BottomSheet */}
      <BottomSheet
        visible={securitySheetVisible}
        onClose={closeSecuritySheet}
        title="Changer le mot de passe"
        footer={
          <>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={closeSecuritySheet}
            >
              <Text style={styles.cancelButtonText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.saveButton,
                changePasswordMutation.isPending && styles.buttonLoading,
              ]}
              onPress={handleChangePassword}
              disabled={changePasswordMutation.isPending}
            >
              {changePasswordMutation.isPending ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <>
                  <Lock size={16} color="white" />
                  <Text style={styles.saveButtonText}>Changer</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        }
      >
        <View style={styles.editForm}>
          <TextInput
            style={styles.input}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Mot de passe actuel"
            secureTextEntry
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={styles.input}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Nouveau mot de passe"
            secureTextEntry
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={styles.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Confirmer"
            secureTextEntry
            placeholderTextColor={colors.textMuted}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={timezoneSheetVisible}
        onClose={() => setTimezoneSheetVisible(false)}
        title="Choisir le fuseau horaire"
      >
        <View style={styles.chipGrid}>
          {TIMEZONE_OPTIONS.map((opt) => {
            const isSelected = timezone === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.chip,
                  isSelected && {
                    backgroundColor: colors.accent,
                    borderColor: colors.accent,
                  },
                  !isSelected && {
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceSecondary,
                  },
                ]}
                onPress={() => handleTimezoneSelect(opt.value)}
                disabled={updateParentProfile.isPending}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.chipText,
                    isSelected && { color: "white", fontWeight: "700" },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheet>

      {feedback && (
        <FeedbackModal
          visible={feedback.visible}
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          primaryLabel={feedback.primaryLabel}
          onPrimaryPress={
            feedback.onPrimaryPress
              ? () => {
                  feedback.onPrimaryPress?.();
                  closeFeedback();
                }
              : undefined
          }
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
    userBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.accentLight,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
    },
    userBadgeText: {
      fontSize: 10,
      color: colors.accent,
      fontWeight: "600",
    },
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
    profileDisplay: {
      paddingVertical: 4,
    },
    profileName: {
      fontSize: 15,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    profileEmail: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 2,
    },
    profilePhone: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    editForm: {
      gap: 12,
    },
    input: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 12,
      fontSize: 14,
      color: colors.textPrimary,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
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
    avatarPickerButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.accentLight,
      borderRadius: 12,
      padding: 12,
    },
    avatarPickerText: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.accent,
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
    notifGroupLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginTop: 8,
      marginBottom: 2,
    },
    preferenceValue: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    chipGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      paddingVertical: 8,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 20,
      borderWidth: 1.5,
      minWidth: 80,
    },
    chipText: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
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
    childRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 10,
    },
    childName: {
      fontSize: 14,
      color: colors.textPrimary,
      fontWeight: "500",
    },
    childGrade: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    emptyText: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: "center",
      paddingVertical: 12,
    },
    subscriptionText: {
      fontSize: 14,
      color: colors.textPrimary,
      marginTop: 4,
    },
    versionText: {
      fontSize: 12,
      color: colors.divider,
      textAlign: "center",
      marginTop: 24,
    },
  });
