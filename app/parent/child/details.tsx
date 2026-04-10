import React, { useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Platform,
  Image,
  ActivityIndicator,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  ChevronLeft,
  Calendar,
  BookOpen,
  TrendingUp,
  ChevronRight,
  User,
  Cake,
  GraduationCap,
  Trash2,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  MoreVertical,
  Edit as EditIcon,
  Save,
  Mail,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  Camera,
} from "lucide-react-native";

import * as ImagePicker from "expo-image-picker";
import { FONTS } from "@/config/fonts";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { updateChild } from "@/store/slices/childrenSlice";
import {
  useChild,
  useUpdateChild,
  useDeleteChild,
  useUploadChildAvatar,
} from "@/hooks/api/parent";
import { resolveAvatarUrl } from "@/hooks/api/auth";
import { useSessions } from "@/hooks/api/sessions";
import {
  useChildLessons,
  useAssignLesson,
  useRemoveLesson,
} from "@/hooks/api/lessons";
import { useActivities } from "@/hooks/api/performance";
import AssignLessonModal from "@/components/AssignLessonModal";
import { resolveSubjectDisplayName } from "@/utils/sessionDisplay";
import { THEME } from "@/config/theme";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { Skeleton, BottomSheet } from "@/components/ui";
import { ACTIVITY_TYPE_LABELS } from "@/constants/performance";

const CHILD_COLORS = [
  "#3B82F6",
  "#EC4899",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EF4444",
  "#14B8A6",
  "#F97316",
];

function colorFromId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CHILD_COLORS[Math.abs(hash) % CHILD_COLORS.length];
}

const GRADES = [
  "Maternelle",
  "CP",
  "CE1",
  "CE2",
  "CM1",
  "CM2",
  "6ème",
  "5ème",
  "4ème",
  "3ème",
];

const calculateAge = (dateOfBirth: string): number => {
  const today = new Date();
  const birthDate = new Date(dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }
  return age;
};

function getSessionStatusColor(status: string): string {
  const key = status?.toUpperCase();
  if (key === "COMPLETED") return "#10B981";
  if (key === "SCHEDULED" || key === "CONFIRMED") return "#3B82F6";
  if (key === "PENDING" || key === "REQUESTED") return "#F59E0B";
  if (key === "CANCELLED") return "#EF4444";
  return "#94A3B8";
}

function getSessionStatusLabel(status: string): string {
  const key = status?.toUpperCase();
  if (key === "COMPLETED") return "Terminé";
  if (key === "SCHEDULED" || key === "CONFIRMED") return "Planifié";
  if (key === "PENDING" || key === "REQUESTED") return "En attente";
  if (key === "CANCELLED") return "Annulé";
  return status;
}

function getModeLabel(mode: string | undefined): string | null {
  if (!mode) return null;
  const key = mode.toUpperCase();
  if (key === "ONLINE") return "En ligne";
  if (key === "PRESENTIAL" || key === "IN_PERSON") return "Présentiel";
  return mode;
}

type ModalConfig = {
  type: "confirm-delete" | "confirm-unassign" | "error" | "success";
  title: string;
  message: string;
};

export default function ChildDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams();
  const childId = params.id as string;
  const { data: apiChild, isLoading: isChildLoading } = useChild(childId);
  const updateChildMutation = useUpdateChild();
  const deleteChildMutation = useDeleteChild();
  const uploadChildAvatar = useUploadChildAvatar();
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const { data: sessionsData = [] } = useSessions();
  const { data: assignedLessons = [] } = useChildLessons(childId);
  const assignLessonMutation = useAssignLesson();
  const removeLessonMutation = useRemoveLesson();
  const { data: performanceActivities = [] } = useActivities(childId, 10);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const assignedLessonIds = useMemo(
    () => assignedLessons.map((a) => a.lessonId),
    [assignedLessons],
  );

  const localChild = useAppSelector((state) =>
    state.children.children.find((c) => c.id === childId),
  );
  const child = useMemo(() => {
    if (localChild)
      return {
        ...localChild,
        userId: apiChild?.userId ?? null,
        user: apiChild?.user ?? null,
      };
    if (!apiChild) return undefined;
    return {
      id: apiChild.id,
      name: apiChild.name,
      dateOfBirth:
        apiChild.dateOfBirth ?? new Date().toISOString().split("T")[0],
      grade: apiChild.grade,
      color: colorFromId(apiChild.id),
      userId: apiChild.userId ?? null,
      user: apiChild.user ?? null,
    };
  }, [apiChild, localChild]);

  const childColor = child?.color || colorFromId(childId);
  const styles = useMemo(() => createStyles(colors), [colors]);
  const credStyles = useMemo(() => createCredentialStyles(colors), [colors]);

  // Sessions for this child
  const childSessions = useMemo(() => {
    const rows = Array.isArray(sessionsData) ? sessionsData : [];
    return rows
      .filter(
        (session: any) =>
          session?.childId === childId || session?.child?.id === childId,
      )
      .sort((a: any, b: any) => {
        const dateA = new Date(a?.startTime ?? 0).getTime();
        const dateB = new Date(b?.startTime ?? 0).getTime();
        return dateB - dateA;
      })
      .slice(0, 10);
  }, [childId, sessionsData]);

  const totalSessions = childSessions.length;

  const [editedName, setEditedName] = useState(child?.name || "");
  const [editedDateOfBirth, setEditedDateOfBirth] = useState(
    child?.dateOfBirth || "",
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [editedGrade, setEditedGrade] = useState(child?.grade || "");
  const [editedColor, setEditedColor] = useState(child?.color);
  const [editSheetVisible, setEditSheetVisible] = useState(false);
  const [dropdownVisible, setDropdownVisible] = useState(false);

  const [credentialSheetVisible, setCredentialSheetVisible] = useState(false);
  const [editedEmail, setEditedEmail] = useState("");
  const [editedPassword, setEditedPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isCreatingCredentials, setIsCreatingCredentials] = useState(false);
  const [credentialError, setCredentialError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAssigningLessons, setIsAssigningLessons] = useState(false);
  const [pendingUnassignLessonId, setPendingUnassignLessonId] = useState<
    string | null
  >(null);
  const [unassignTarget, setUnassignTarget] = useState<{
    lessonId: string;
    lessonTitle: string;
  } | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState<ModalConfig>({
    type: "confirm-delete",
    title: "",
    message: "",
  });

  const showModal = useCallback((config: ModalConfig) => {
    setModalConfig(config);
    setModalVisible(true);
  }, []);

  const handleDeletePress = useCallback(() => {
    showModal({
      type: "confirm-delete",
      title: "Supprimer ce profil ?",
      message: `Le profil de ${child?.name} sera définitivement supprimé. Cette action est irréversible.`,
    });
  }, [child?.name, showModal]);

  const handleDeleteConfirm = useCallback(async () => {
    try {
      setIsDeleting(true);
      await deleteChildMutation.mutateAsync(childId);
      setModalVisible(false);
      router.back();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Impossible de supprimer ce profil.";
      setModalVisible(false);
      showModal({
        type: "error",
        title: "Suppression impossible",
        message,
      });
    } finally {
      setIsDeleting(false);
    }
  }, [childId, deleteChildMutation, router, showModal]);

  const handleUnassignPress = useCallback(
    (lessonId: string, lessonTitle: string) => {
      setUnassignTarget({ lessonId, lessonTitle });
      showModal({
        type: "confirm-unassign",
        title: "Retirer cette leçon ?",
        message: `La leçon "${lessonTitle}" sera retirée du profil de ${child?.name}.`,
      });
    },
    [child?.name, showModal],
  );

  const handleUnassignConfirm = useCallback(async () => {
    if (!unassignTarget) return;
    try {
      setPendingUnassignLessonId(unassignTarget.lessonId);
      await removeLessonMutation.mutateAsync({
        childId,
        lessonId: unassignTarget.lessonId,
      });
      setModalVisible(false);
      setUnassignTarget(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Impossible de retirer cette leçon.";
      setModalVisible(false);
      setUnassignTarget(null);
      showModal({
        type: "error",
        title: "Retrait impossible",
        message,
      });
    } finally {
      setPendingUnassignLessonId(null);
    }
  }, [childId, removeLessonMutation, showModal, unassignTarget]);

  const hasCredentials = !!child?.userId;
  const isConfirmActionPending = isDeleting || pendingUnassignLessonId !== null;
  const emailTrimmedForValidation = editedEmail.trim().toLowerCase();
  const currentEmailNormalized = (child?.user?.email ?? "")
    .trim()
    .toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const emailIssue = !emailTrimmedForValidation
    ? "L'adresse email est requise."
    : !emailRegex.test(emailTrimmedForValidation)
      ? "Adresse email invalide."
      : null;

  const passwordIssue =
    !hasCredentials && !editedPassword
      ? "Le mot de passe est requis."
      : editedPassword && editedPassword.length < 8
        ? "Le mot de passe doit contenir au moins 8 caractères."
        : null;

  const confirmPasswordIssue =
    !hasCredentials && !confirmPassword
      ? "Veuillez confirmer le mot de passe."
      : editedPassword && !confirmPassword
        ? "Veuillez confirmer le mot de passe."
        : confirmPassword && !editedPassword
          ? "Saisissez d'abord le nouveau mot de passe."
          : (editedPassword || confirmPassword) &&
              editedPassword !== confirmPassword
            ? "Les mots de passe ne correspondent pas."
            : null;

  const noCredentialChanges =
    hasCredentials &&
    emailTrimmedForValidation === currentEmailNormalized &&
    !editedPassword &&
    !confirmPassword;

  const isCredentialSubmitDisabled =
    isCreatingCredentials ||
    !!emailIssue ||
    !!passwordIssue ||
    !!confirmPasswordIssue ||
    noCredentialChanges;

  const handleCreateCredentials = useCallback(async () => {
    const emailTrimmed = editedEmail.trim().toLowerCase();
    const firstInlineIssue =
      emailIssue || passwordIssue || confirmPasswordIssue;
    if (firstInlineIssue) {
      setCredentialError(firstInlineIssue);
      return;
    }

    const body: { email?: string; password?: string } = {};
    if (!hasCredentials) {
      // Creating: always send both
      body.email = emailTrimmed;
      body.password = editedPassword;
    } else {
      // Editing: send only changed fields
      if (emailTrimmed !== child?.user?.email) {
        body.email = emailTrimmed;
      }
      if (editedPassword) {
        body.password = editedPassword;
      }
      if (!body.email && !body.password) {
        setCredentialSheetVisible(false);
        return;
      }
    }

    try {
      setIsCreatingCredentials(true);
      setCredentialError(null);
      await updateChildMutation.mutateAsync({ id: childId, body });
      setCredentialSheetVisible(false);
      setEditedEmail("");
      setEditedPassword("");
      setConfirmPassword("");
      showModal({
        type: "success",
        title: hasCredentials ? "Compte modifié" : "Compte créé",
        message: hasCredentials
          ? "Les identifiants ont été mis à jour."
          : `Le compte de connexion a été créé avec l'adresse ${emailTrimmed}.`,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Impossible de sauvegarder les identifiants.";
      setCredentialError(message);
    } finally {
      setIsCreatingCredentials(false);
    }
  }, [
    editedEmail,
    editedPassword,
    confirmPassword,
    childId,
    child?.user?.email,
    hasCredentials,
    updateChildMutation,
    showModal,
    emailIssue,
    passwordIssue,
    confirmPasswordIssue,
  ]);

  const handleCredentialCancel = useCallback(() => {
    setEditedEmail("");
    setEditedPassword("");
    setConfirmPassword("");
    setCredentialError(null);
    setShowPassword(false);
    setCredentialSheetVisible(false);
  }, []);

  if (!child) {
    if (isChildLoading) {
      return (
        <SafeAreaView style={styles.container} edges={["top"]}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: 24 + insets.bottom },
            ]}
          >
            {/* Skeleton header */}
            <View style={styles.topNav}>
              <Skeleton
                width={40}
                height={40}
                borderRadius={12}
                style={{ backgroundColor: colors.surfaceTertiary }}
              />
              <View style={{ flex: 1 }} />
              <Skeleton
                width={40}
                height={40}
                borderRadius={12}
                style={{ backgroundColor: colors.surfaceTertiary }}
              />
            </View>

            {/* Skeleton profile card */}
            <View style={[styles.profileCard, { borderColor: colors.border }]}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                  marginBottom: 16,
                }}
              >
                <Skeleton
                  width={72}
                  height={72}
                  borderRadius={20}
                  style={{ backgroundColor: colors.surfaceTertiary }}
                />
                <View style={{ flex: 1, gap: 8 }}>
                  <Skeleton
                    width="60%"
                    height={22}
                    borderRadius={8}
                    style={{ backgroundColor: colors.surfaceTertiary }}
                  />
                  <Skeleton
                    width="40%"
                    height={14}
                    borderRadius={6}
                    style={{ backgroundColor: colors.surfaceTertiary }}
                  />
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Skeleton
                  width="30%"
                  height={36}
                  borderRadius={10}
                  style={{ backgroundColor: colors.surfaceTertiary }}
                />
                <Skeleton
                  width="30%"
                  height={36}
                  borderRadius={10}
                  style={{ backgroundColor: colors.surfaceTertiary }}
                />
                <Skeleton
                  width="30%"
                  height={36}
                  borderRadius={10}
                  style={{ backgroundColor: colors.surfaceTertiary }}
                />
              </View>
            </View>

            {/* Skeleton stats */}
            <View
              style={{
                flexDirection: "row",
                gap: 12,
                marginBottom: 20,
                paddingHorizontal: 20,
              }}
            >
              <Skeleton
                height={80}
                borderRadius={16}
                style={{ flex: 1, backgroundColor: colors.surfaceTertiary }}
              />
              <Skeleton
                height={80}
                borderRadius={16}
                style={{ flex: 1, backgroundColor: colors.surfaceTertiary }}
              />
            </View>

            {/* Skeleton sessions */}
            <View style={{ paddingHorizontal: 20, gap: 12 }}>
              <Skeleton
                width="45%"
                height={18}
                borderRadius={8}
                style={{ backgroundColor: colors.surfaceTertiary }}
              />
              <Skeleton
                height={64}
                borderRadius={16}
                style={{ backgroundColor: colors.surfaceTertiary }}
              />
              <Skeleton
                height={64}
                borderRadius={16}
                style={{ backgroundColor: colors.surfaceTertiary }}
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Enfant non trouvé</Text>
          <TouchableOpacity
            style={[
              styles.backButton,
              {
                borderColor: colors.border,
                backgroundColor: colors.surfaceSecondary,
              },
            ]}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Retour</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleSave = async () => {
    if (!editedName.trim() || !editedDateOfBirth || !editedGrade) return;
    try {
      setIsSaving(true);
      setSaveError(null);
      await updateChildMutation.mutateAsync({
        id: childId,
        body: {
          name: editedName.trim(),
          dateOfBirth: editedDateOfBirth,
          grade: editedGrade,
        },
      });
      dispatch(
        updateChild({
          id: childId,
          updates: {
            name: editedName.trim(),
            dateOfBirth: editedDateOfBirth,
            grade: editedGrade,
            color: editedColor,
          },
        }),
      );
      setEditSheetVisible(false);
      setEditSheetVisible(false);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Impossible de sauvegarder.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
    if (selectedDate) {
      setEditedDateOfBirth(selectedDate.toISOString());
    }
  };

  const handleCancel = () => {
    setEditedName(child.name);
    setEditedDateOfBirth(child.dateOfBirth);
    setEditedGrade(child.grade);
    setEditedColor(child.color);
    setSaveError(null);
    setEditSheetVisible(false);
  };

  const pickChildImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      showModal({
        type: "error",
        title: "Permission refusée",
        message:
          "Nous avons besoin de l'accès à la galerie pour changer la photo.",
      });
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
        await uploadChildAvatar.mutateAsync({
          childId,
          uri: asset.uri,
          fileName,
        });
      } catch (err) {
        console.error("[child avatar upload]", err);
        setAvatarUri(null);
        showModal({
          type: "error",
          title: "Erreur",
          message: "Impossible de mettre à jour la photo.",
        });
      }
    }
  };
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 24 + insets.bottom },
        ]}
      >
        {/* Top nav: back + more menu */}
        <View style={styles.topNav}>
          <TouchableOpacity
            style={[
              styles.backButton,
              {
                borderColor: childColor + "40",
                backgroundColor: childColor + "10",
              },
            ]}
            onPress={() => router.back()}
          >
            <ChevronLeft size={22} color={childColor} />
          </TouchableOpacity>
          <View>
            <TouchableOpacity
              style={[
                styles.moreButton,
                {
                  borderColor: childColor + "40",
                  backgroundColor: childColor + "10",
                },
              ]}
              onPress={() => setDropdownVisible(!dropdownVisible)}
            >
              <MoreVertical size={18} color={childColor} />
            </TouchableOpacity>
            {dropdownVisible && (
              <View style={styles.dropdown}>
                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={() => {
                    setDropdownVisible(false);
                    setSaveError(null);
                    setEditedName(child.name);
                    setEditedDateOfBirth(child.dateOfBirth);
                    setEditedGrade(child.grade);
                    setEditedColor(child.color);
                    setEditSheetVisible(true);
                    setEditSheetVisible(true);
                  }}
                >
                  <EditIcon size={16} color={colors.textPrimary} />
                  <Text style={styles.dropdownItemText}>Modifier</Text>
                </TouchableOpacity>
                <View style={styles.dropdownDivider} />
                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={() => {
                    setDropdownVisible(false);
                    handleDeletePress();
                  }}
                  disabled={isDeleting}
                >
                  <Trash2 size={16} color={THEME.colors.error} />
                  <Text
                    style={[
                      styles.dropdownItemText,
                      { color: THEME.colors.error },
                    ]}
                  >
                    Supprimer
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {/* Carte profil */}
        <View style={[styles.profileCard, { borderColor: childColor + "40" }]}>
          <View style={styles.profileHeader}>
            <TouchableOpacity
              style={[styles.avatarCircle, { backgroundColor: childColor }]}
              onPress={pickChildImage}
              activeOpacity={0.7}
            >
              {avatarUri || resolveAvatarUrl(apiChild?.avatarUrl) ? (
                <Image
                  source={{
                    uri: avatarUri ?? resolveAvatarUrl(apiChild?.avatarUrl)!,
                  }}
                  style={styles.avatarImage}
                />
              ) : (
                <Text style={styles.avatarInitial}>
                  {child.name.charAt(0).toUpperCase()}
                </Text>
              )}
              <View style={styles.avatarCameraOverlay}>
                <Camera size={14} color="white" />
              </View>
            </TouchableOpacity>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{child.name}</Text>
              <Text style={styles.profileDetails}>
                {calculateAge(child.dateOfBirth)} ans • {child.grade}
              </Text>
            </View>
          </View>

          {/* Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <BookOpen size={16} color={childColor} />
              <Text style={styles.statValue}>{totalSessions}</Text>
              <Text style={styles.statLabel}>Sessions</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <TrendingUp size={16} color={childColor} />
              <Text style={styles.statValue}>
                {
                  childSessions.filter(
                    (s: any) => s?.status?.toUpperCase() === "COMPLETED",
                  ).length
                }
              </Text>
              <Text style={styles.statLabel}>Terminées</Text>
            </View>
          </View>
        </View>

        {/* Connexion enfant */}
        <TouchableOpacity
          style={credStyles.credentialCard}
          onPress={() => {
            setCredentialError(null);
            if (hasCredentials) {
              setEditedEmail(child.user?.email ?? "");
              setEditedPassword("");
              setConfirmPassword("");
            } else {
              setEditedEmail("");
              setEditedPassword("");
              setConfirmPassword("");
            }
            setCredentialSheetVisible(true);
          }}
        >
          <View style={styles.scheduleLeft}>
            <View
              style={[
                styles.scheduleIcon,
                {
                  backgroundColor: hasCredentials
                    ? "#10B98115"
                    : childColor + "15",
                },
              ]}
            >
              <KeyRound
                size={20}
                color={hasCredentials ? "#10B981" : childColor}
              />
            </View>
            <View>
              <Text style={styles.scheduleTitle}>
                {hasCredentials ? "Compte actif" : "Connexion enfant"}
              </Text>
              <Text
                style={
                  hasCredentials
                    ? credStyles.credentialEmail
                    : styles.scheduleSubtitle
                }
              >
                {hasCredentials ? child.user?.email : "Créer un compte"}
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </TouchableOpacity>

        {/* Planning tuteurs */}
        <TouchableOpacity
          style={styles.scheduleCard}
          onPress={() => router.push(`/parent/child/schedule?id=${childId}`)}
        >
          <View style={styles.scheduleLeft}>
            <View
              style={[
                styles.scheduleIcon,
                { backgroundColor: childColor + "15" },
              ]}
            >
              <Calendar size={20} color={childColor} />
            </View>
            <View>
              <Text style={styles.scheduleTitle}>Planning des tuteurs</Text>
              <Text style={styles.scheduleSubtitle}>Voir le calendrier</Text>
            </View>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </TouchableOpacity>

        {/* Leçons assignées */}
        <View style={styles.section}>
          <View style={styles.lessonSectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <BookOpen size={18} color={childColor} />
              <Text style={styles.sectionTitle}>Leçons assignées</Text>
            </View>
            <View
              style={[
                styles.lessonCountBadge,
                { borderColor: childColor + "35" },
              ]}
            >
              <Text style={[styles.lessonCountText, { color: childColor }]}>
                {assignedLessons.length}
              </Text>
            </View>
          </View>
          {assignedLessons.length === 0 ? (
            <View style={styles.emptyActivity}>
              <Text style={styles.emptyActivityText}>
                Aucune leçon assignée
              </Text>
            </View>
          ) : (
            assignedLessons.map((assignment) => (
              <View key={assignment.id} style={styles.lessonCard}>
                <View style={styles.lessonCardTopRow}>
                  <View
                    style={[
                      styles.lessonCardIcon,
                      { backgroundColor: childColor + "15" },
                    ]}
                  >
                    <BookOpen size={16} color={childColor} />
                  </View>
                  <View style={styles.lessonCardMainContent}>
                    <Text style={styles.lessonCardTitle}>
                      {assignment.lesson.title}
                    </Text>
                    {assignment.lesson.series?.title ? (
                      <Text style={styles.lessonSeriesText}>
                        Série: {assignment.lesson.series.title}
                      </Text>
                    ) : null}
                    {assignment.lesson.description && (
                      <Text style={styles.lessonCardDescription}>
                        {assignment.lesson.description}
                      </Text>
                    )}
                    <View style={styles.lessonMetaRow}>
                      {assignment.lesson.duration ? (
                        <View style={styles.lessonMetaBadge}>
                          <Clock size={12} color={colors.textSecondary} />
                          <Text style={styles.lessonMetaBadgeText}>
                            {assignment.lesson.duration}
                          </Text>
                        </View>
                      ) : null}
                      <View style={styles.lessonMetaBadge}>
                        <Calendar size={12} color={colors.textSecondary} />
                        <Text style={styles.lessonMetaBadgeText}>
                          Assignée le{" "}
                          {new Date(assignment.assignedAt).toLocaleDateString(
                            "fr-FR",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            },
                          )}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      handleUnassignPress(
                        assignment.lessonId,
                        assignment.lesson.title,
                      )
                    }
                    style={styles.lessonRemoveButton}
                    disabled={pendingUnassignLessonId === assignment.lessonId}
                  >
                    {pendingUnassignLessonId === assignment.lessonId ? (
                      <ActivityIndicator size="small" color="#EF4444" />
                    ) : (
                      <Trash2 size={16} color="#EF4444" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
          <TouchableOpacity
            onPress={() => setAssignModalVisible(true)}
            style={[
              styles.lessonAssignButton,
              { borderColor: childColor + "30" },
              isAssigningLessons && styles.lessonAssignButtonDisabled,
            ]}
            disabled={isAssigningLessons}
          >
            <View style={styles.scheduleCardContent}>
              <View
                style={[
                  styles.scheduleIcon,
                  { backgroundColor: childColor + "15" },
                ]}
              >
                <BookOpen size={20} color={childColor} />
              </View>
              <View>
                <Text style={styles.scheduleTitle}>Assigner une leçon</Text>
                <Text style={styles.scheduleSubtitle}>
                  Ajouter du contenu pédagogique
                </Text>
              </View>
            </View>
            {isAssigningLessons ? (
              <ActivityIndicator size="small" color={childColor} />
            ) : (
              <ChevronRight size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>
        </View>

        {/* Activité récente — sessions with tutors */}
        <View style={styles.section}>
          <View style={styles.sectionTitleContainer}>
            <Clock size={18} color={childColor} />
            <Text style={styles.sectionTitle}>Activité récente</Text>
          </View>
          {childSessions.length === 0 ? (
            <View style={styles.emptyActivity}>
              <Text style={styles.emptyActivityText}>
                Aucune session pour le moment
              </Text>
            </View>
          ) : (
            childSessions.map((session: any) => {
              const tutorName = session.tutor
                ? `${session.tutor.firstName ?? ""} ${session.tutor.lastName ?? ""}`.trim() ||
                  "Tuteur"
                : "Tuteur";
              const subjectName = resolveSubjectDisplayName(session, "Cours");
              const statusColor = getSessionStatusColor(session.status);
              const statusLabel = getSessionStatusLabel(session.status);
              const modeLabel = getModeLabel(session.mode);
              const sessionDate = new Date(session.startTime);
              const formattedDate = sessionDate.toLocaleDateString("fr-FR", {
                weekday: "short",
                day: "numeric",
                month: "long",
                hour: "2-digit",
                minute: "2-digit",
              });

              return (
                <View key={session.id} style={styles.sessionCard}>
                  <View style={styles.sessionHeader}>
                    <View style={styles.sessionInfo}>
                      <Text style={styles.sessionTutor}>{tutorName}</Text>
                      <Text style={styles.sessionSubject}>{subjectName}</Text>
                      <Text style={styles.sessionDate}>{formattedDate}</Text>
                    </View>
                    <View style={styles.sessionBadges}>
                      <View
                        style={[
                          styles.sessionStatusBadge,
                          { backgroundColor: statusColor + "15" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sessionStatusText,
                            { color: statusColor },
                          ]}
                        >
                          {statusLabel}
                        </Text>
                      </View>
                      {modeLabel && (
                        <View style={styles.sessionModeBadge}>
                          <Text style={styles.sessionModeText}>
                            {modeLabel}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Progression — performance activities */}
        <View style={styles.section}>
          <View style={styles.sectionTitleContainer}>
            <BookOpen size={18} color={childColor} />
            <Text style={styles.sectionTitle}>Progression</Text>
          </View>
          {performanceActivities.length === 0 ? (
            <View style={styles.emptyActivity}>
              <Text style={styles.emptyActivityText}>
                Aucune activité pour le moment
              </Text>
            </View>
          ) : (
            performanceActivities.map((activity) => {
              const typeLabel =
                ACTIVITY_TYPE_LABELS[activity.activityType] ??
                activity.activityType;
              const subjectName = activity.subject?.name ?? "Cours";
              const formattedDate = new Date(
                activity.recordedAt,
              ).toLocaleDateString("fr-FR", {
                weekday: "short",
                day: "numeric",
                month: "long",
              });
              const scoreText =
                activity.score != null
                  ? `${Math.round(activity.score)}%`
                  : null;

              return (
                <View key={activity.id} style={styles.sessionCard}>
                  <View style={styles.sessionHeader}>
                    <View style={styles.sessionInfo}>
                      <Text style={styles.sessionTutor}>
                        {activity.title ?? typeLabel}
                      </Text>
                      <Text style={styles.sessionSubject}>{subjectName}</Text>
                      <Text style={styles.sessionDate}>{formattedDate}</Text>
                    </View>
                    <View style={styles.sessionBadges}>
                      <View
                        style={[
                          styles.sessionStatusBadge,
                          { backgroundColor: childColor + "15" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sessionStatusText,
                            { color: childColor },
                          ]}
                        >
                          {typeLabel}
                        </Text>
                      </View>
                      {scoreText && (
                        <View style={styles.sessionModeBadge}>
                          <Text style={styles.sessionModeText}>
                            {scoreText}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
      <AssignLessonModal
        visible={assignModalVisible}
        onClose={() => setAssignModalVisible(false)}
        onAssign={async (lessonIds) => {
          try {
            setIsAssigningLessons(true);
            await assignLessonMutation.mutateAsync({ childId, lessonIds });
            setAssignModalVisible(false);
          } catch (err) {
            const message =
              err instanceof Error
                ? err.message
                : "Impossible d'assigner la leçon.";
            showModal({
              type: "error",
              title: "Assignation impossible",
              message,
            });
          } finally {
            setIsAssigningLessons(false);
          }
        }}
        assignedLessonIds={assignedLessonIds}
      />

      {/* Edit BottomSheet */}
      <BottomSheet
        visible={editSheetVisible}
        onClose={() => {
          if (isSaving) return;
          handleCancel();
          setEditSheetVisible(false);
        }}
        title="Modifier le profil"
        subtitle={child.name}
        footer={
          <View style={styles.editSheetFooter}>
            <TouchableOpacity
              style={styles.editSheetCancelBtn}
              onPress={() => {
                if (isSaving) return;
                handleCancel();
                setEditSheetVisible(false);
              }}
              disabled={isSaving}
            >
              <Text style={styles.editSheetCancelText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.editSheetSaveBtn,
                { backgroundColor: childColor },
                isSaving && { opacity: 0.6 },
              ]}
              onPress={handleSave}
              disabled={
                isSaving ||
                !editedName.trim() ||
                !editedDateOfBirth ||
                !editedGrade
              }
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Save size={16} color="white" />
              )}
              <Text style={styles.editSheetSaveText}>
                {isSaving ? "Enregistrement..." : "Enregistrer"}
              </Text>
            </TouchableOpacity>
          </View>
        }
      >
        <View style={styles.editForm}>
          {/* Nom */}
          <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
              <User size={14} color={colors.textSecondary} />
              <Text style={styles.inputLabelText}>Nom</Text>
            </View>
            <TextInput
              style={[styles.input, { borderColor: childColor + "50" }]}
              value={editedName}
              onChangeText={setEditedName}
              placeholder="Nom de l'enfant"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          {/* Date de naissance */}
          <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
              <Cake size={14} color={colors.textSecondary} />
              <Text style={styles.inputLabelText}>Date de naissance</Text>
            </View>
            <TouchableOpacity
              style={[styles.dateButton, { borderColor: childColor + "50" }]}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={styles.dateButtonText}>
                {new Date(editedDateOfBirth).toLocaleDateString("fr-FR")}
              </Text>
              <Calendar size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Classe */}
          <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
              <GraduationCap size={14} color={colors.textSecondary} />
              <Text style={styles.inputLabelText}>Classe</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.gradeScroll}
            >
              <View style={styles.gradeContainer}>
                {GRADES.map((grade) => (
                  <TouchableOpacity
                    key={grade}
                    style={[
                      styles.gradeChip,
                      editedGrade === grade && {
                        backgroundColor: childColor + "15",
                        borderColor: childColor,
                      },
                    ]}
                    onPress={() => setEditedGrade(grade)}
                  >
                    <Text
                      style={[
                        styles.gradeChipText,
                        editedGrade === grade && { color: childColor },
                      ]}
                    >
                      {grade}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          {saveError && (
            <View style={styles.saveErrorBox}>
              <Text style={styles.saveErrorText}>{saveError}</Text>
            </View>
          )}
        </View>
      </BottomSheet>

      {/* Credential BottomSheet */}
      <BottomSheet
        visible={credentialSheetVisible}
        onClose={() => {
          if (isCreatingCredentials) return;
          handleCredentialCancel();
        }}
        title={hasCredentials ? "Modifier le compte" : "Créer un compte"}
        subtitle={`Identifiants de connexion pour ${child.name}`}
        showCloseButton={false}
        footer={
          <View style={styles.editSheetFooter}>
            <TouchableOpacity
              style={styles.editSheetCancelBtn}
              onPress={handleCredentialCancel}
              disabled={isCreatingCredentials}
            >
              <Text style={styles.editSheetCancelText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.editSheetSaveBtn,
                { backgroundColor: childColor },
                isCredentialSubmitDisabled && styles.editSheetSaveBtnDisabled,
              ]}
              onPress={handleCreateCredentials}
              disabled={isCredentialSubmitDisabled}
            >
              {isCreatingCredentials ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <KeyRound
                  size={16}
                  color={
                    isCredentialSubmitDisabled ? colors.textMuted : "white"
                  }
                />
              )}
              <Text
                style={[
                  styles.editSheetSaveText,
                  isCredentialSubmitDisabled &&
                    styles.editSheetSaveTextDisabled,
                ]}
              >
                {isCreatingCredentials
                  ? "Enregistrement..."
                  : hasCredentials
                    ? "Enregistrer"
                    : "Créer"}
              </Text>
            </TouchableOpacity>
          </View>
        }
      >
        <View style={styles.editForm}>
          {/* Email */}
          <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
              <Mail size={14} color={colors.textSecondary} />
              <Text style={styles.inputLabelText}>Email</Text>
            </View>
            <TextInput
              style={[
                styles.input,
                { borderColor: childColor + "50" },
                emailIssue && styles.inputError,
              ]}
              value={editedEmail}
              onChangeText={(text) => {
                setEditedEmail(text);
                setCredentialError(null);
              }}
              placeholder="email@exemple.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {emailIssue && (
              <Text style={styles.inlineFieldError}>{emailIssue}</Text>
            )}
          </View>

          {/* Mot de passe */}
          <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
              <Lock size={14} color={colors.textSecondary} />
              <Text style={styles.inputLabelText}>
                {hasCredentials
                  ? "Nouveau mot de passe (optionnel)"
                  : "Mot de passe (min. 8 caractères)"}
              </Text>
            </View>
            <View style={credStyles.passwordInputWrapper}>
              <TextInput
                style={[
                  credStyles.passwordInput,
                  { borderColor: childColor + "50" },
                  passwordIssue && styles.inputError,
                ]}
                value={editedPassword}
                onChangeText={(text) => {
                  setEditedPassword(text);
                  setCredentialError(null);
                }}
                placeholder="Mot de passe"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={credStyles.passwordToggle}
                onPress={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff size={18} color={colors.textMuted} />
                ) : (
                  <Eye size={18} color={colors.textMuted} />
                )}
              </TouchableOpacity>
            </View>
            {passwordIssue && (
              <Text style={styles.inlineFieldError}>{passwordIssue}</Text>
            )}
          </View>

          {/* Confirmer mot de passe */}
          <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
              <Lock size={14} color={colors.textSecondary} />
              <Text style={styles.inputLabelText}>
                Confirmer le mot de passe
              </Text>
            </View>
            <TextInput
              style={[
                styles.input,
                { borderColor: childColor + "50" },
                confirmPasswordIssue && styles.inputError,
              ]}
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                setCredentialError(null);
              }}
              placeholder="Confirmer le mot de passe"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            {confirmPasswordIssue && (
              <Text style={styles.inlineFieldError}>
                {confirmPasswordIssue}
              </Text>
            )}
          </View>

          {credentialError && (
            <View style={styles.saveErrorBox}>
              <Text style={styles.saveErrorText}>{credentialError}</Text>
            </View>
          )}
        </View>
      </BottomSheet>

      {/* Date Picker Modal */}
      {showDatePicker && (
        <>
          {Platform.OS === "ios" ? (
            <Modal visible transparent animationType="slide">
              <View style={styles.modalOverlay}>
                <View
                  style={[
                    styles.modalContent,
                    { paddingBottom: 30 + insets.bottom },
                  ]}
                >
                  <View style={styles.modalHeader}>
                    <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                      <Text style={[styles.modalButton, { color: childColor }]}>
                        Annuler
                      </Text>
                    </TouchableOpacity>
                    <Text style={styles.modalTitle}>Date de naissance</Text>
                    <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                      <Text style={[styles.modalButton, { color: childColor }]}>
                        OK
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <DateTimePicker
                    value={new Date(editedDateOfBirth)}
                    mode="date"
                    display="spinner"
                    onChange={handleDateChange}
                    maximumDate={new Date()}
                    locale="fr-FR"
                  />
                </View>
              </View>
            </Modal>
          ) : (
            <DateTimePicker
              value={new Date(editedDateOfBirth)}
              mode="date"
              display="default"
              onChange={handleDateChange}
              maximumDate={new Date()}
            />
          )}
        </>
      )}

      {/* Action modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (isConfirmActionPending) return;
          setModalVisible(false);
        }}
      >
        <View style={styles.actionModalOverlay}>
          <View style={styles.actionModalContent}>
            {/* Icon */}
            <View
              style={[
                styles.actionModalIcon,
                modalConfig.type === "confirm-delete" &&
                  styles.actionModalIconWarn,
                modalConfig.type === "error" && styles.actionModalIconError,
                modalConfig.type === "success" && styles.actionModalIconSuccess,
              ]}
            >
              {modalConfig.type === "confirm-delete" && (
                <AlertTriangle size={28} color="#D97706" />
              )}
              {modalConfig.type === "confirm-unassign" && (
                <Trash2 size={28} color="#EF4444" />
              )}
              {modalConfig.type === "error" && (
                <XCircle size={28} color="#EF4444" />
              )}
              {modalConfig.type === "success" && (
                <CheckCircle size={28} color="#10B981" />
              )}
            </View>

            <Text style={styles.actionModalTitle}>{modalConfig.title}</Text>
            <Text style={styles.actionModalMessage}>{modalConfig.message}</Text>

            <View style={styles.actionModalButtons}>
              {(modalConfig.type === "confirm-delete" ||
                modalConfig.type === "confirm-unassign") && (
                <>
                  <TouchableOpacity
                    style={styles.actionModalBtnSecondary}
                    onPress={() => setModalVisible(false)}
                    disabled={isConfirmActionPending}
                  >
                    <Text style={styles.actionModalBtnSecondaryText}>
                      Annuler
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionModalBtnDanger}
                    onPress={
                      modalConfig.type === "confirm-delete"
                        ? handleDeleteConfirm
                        : handleUnassignConfirm
                    }
                    disabled={isConfirmActionPending}
                  >
                    {isConfirmActionPending ? (
                      <ActivityIndicator size="small" color="white" />
                    ) : (
                      <Trash2 size={15} color="white" />
                    )}
                    <Text style={styles.actionModalBtnDangerText}>
                      {modalConfig.type === "confirm-delete"
                        ? isDeleting
                          ? "Suppression..."
                          : "Supprimer"
                        : pendingUnassignLessonId
                          ? "Retrait..."
                          : "Retirer"}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
              {(modalConfig.type === "error" ||
                modalConfig.type === "success") && (
                <TouchableOpacity
                  style={styles.actionModalBtnSecondary}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.actionModalBtnSecondaryText}>Fermer</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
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
      padding: 20,
      paddingBottom: 0,
    },
    topNav: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },

    // Back button
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      marginBottom: 16,
    },

    // More button + dropdown
    moreButton: {
      width: 40,
      height: 40,
      borderRadius: THEME.radius.md,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
    },
    dropdown: {
      position: "absolute",
      top: 46,
      right: 0,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      paddingVertical: 4,
      minWidth: 160,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 12,
      elevation: 8,
      zIndex: 100,
    },
    dropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    dropdownItemText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    dropdownDivider: {
      height: 1,
      backgroundColor: colors.surfaceTertiary,
      marginHorizontal: 10,
    },

    // Carte profil
    profileCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 24,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      marginBottom: 20,
      position: "relative",
    },
    profileHeader: {
      alignItems: "center",
      marginBottom: 16,
    },
    avatarCircle: {
      width: 80,
      height: 80,
      borderRadius: 40,
      marginBottom: 12,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
    },
    avatarImage: {
      width: 80,
      height: 80,
      borderRadius: 40,
    },
    avatarCameraOverlay: {
      position: "absolute",
      bottom: 0,
      right: 0,
      left: 0,
      height: 24,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "center",
      alignItems: "center",
    },
    avatarInitial: {
      fontFamily: FONTS.fredoka,
      fontSize: 34,
      color: "white",
      fontWeight: "600",
    },
    profileInfo: {
      alignItems: "center",
    },
    profileName: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: colors.textPrimary,
      marginBottom: 4,
    },
    profileDetails: {
      fontSize: 14,
      color: colors.textSecondary,
    },

    // Stats
    statsRow: {
      flexDirection: "row",
      justifyContent: "space-around",
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceTertiary,
    },
    statItem: {
      alignItems: "center",
    },
    statValue: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
      marginTop: 4,
      marginBottom: 2,
    },
    statLabel: {
      fontSize: 11,
      color: colors.textMuted,
    },
    statDivider: {
      width: 1,
      height: "100%",
      backgroundColor: colors.surfaceTertiary,
    },

    // Section
    section: {
      marginBottom: 24,
    },
    lessonSectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    lessonCountBadge: {
      minWidth: 28,
      height: 28,
      paddingHorizontal: 8,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
    },
    lessonCountText: {
      fontFamily: FONTS.fredoka,
      fontSize: 13,
      fontWeight: "700",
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
      marginBottom: 12,
    },
    sectionTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
    },

    // Schedule Card
    scheduleCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      marginBottom: 24,
    },
    scheduleLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    scheduleIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    scheduleTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    scheduleSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
    },

    // Session cards (activity)
    sessionCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    lessonCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      gap: 10,
    },
    lessonCardTopRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },
    lessonCardIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    lessonCardMainContent: {
      flex: 1,
    },
    lessonCardTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 4,
    },
    lessonSeriesText: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 4,
      fontFamily: FONTS.secondary,
    },
    lessonCardDescription: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
      marginBottom: 8,
    },
    lessonMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },
    lessonMetaBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      backgroundColor: colors.surface,
    },
    lessonMetaBadgeText: {
      fontSize: 11,
      color: colors.textSecondary,
      fontFamily: FONTS.secondary,
    },
    lessonRemoveButton: {
      padding: 8,
      borderRadius: 10,
      backgroundColor: "#FEE2E2",
      borderWidth: 1,
      borderColor: "#FECACA",
    },
    sessionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    sessionInfo: {
      flex: 1,
      marginRight: 12,
    },
    sessionTutor: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    sessionSubject: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 4,
    },
    sessionDate: {
      fontSize: 12,
      color: colors.textMuted,
    },
    sessionBadges: {
      alignItems: "flex-end",
      gap: 6,
    },
    sessionStatusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
    },
    sessionStatusText: {
      fontSize: 11,
      fontWeight: "600",
    },
    sessionModeBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: colors.surfaceTertiary,
    },
    sessionModeText: {
      fontSize: 10,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    emptyActivity: {
      paddingVertical: 24,
      alignItems: "center",
    },
    emptyActivityText: {
      fontSize: 14,
      color: colors.textMuted,
      fontStyle: "italic",
    },
    scheduleCardContent: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 12,
    },
    lessonAssignButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      marginBottom: 24,
    },
    lessonAssignButtonDisabled: {
      opacity: 0.7,
    },

    // Edit form (in BottomSheet)
    editForm: {
      gap: 16,
      paddingHorizontal: 4,
    },
    inputGroup: {
      gap: 6,
    },
    inputLabel: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    inputLabelText: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    input: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 12,
      fontSize: 15,
      color: colors.textPrimary,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    inputError: {
      borderColor: colors.error ?? "#EF4444",
    },
    inlineFieldError: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.error ?? "#EF4444",
      lineHeight: 16,
    },
    dateButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    dateButtonText: {
      fontSize: 15,
      color: colors.textPrimary,
    },
    gradeScroll: {
      flexGrow: 0,
    },
    gradeContainer: {
      flexDirection: "row",
      gap: 8,
      paddingVertical: 4,
    },
    gradeChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    gradeChipText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    saveErrorBox: {
      backgroundColor: "#FEF2F2",
      borderRadius: THEME.radius.md,
      padding: 12,
      marginTop: 8,
      borderWidth: 1,
      borderColor: "#FECACA",
    },
    saveErrorText: {
      fontSize: 13,
      color: THEME.colors.error,
    },

    // Edit sheet footer
    editSheetFooter: {
      flexDirection: "row",
      gap: 12,
    },
    editSheetCancelBtn: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: THEME.radius.full,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    editSheetCancelText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    editSheetSaveBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 13,
      borderRadius: THEME.radius.full,
    },
    editSheetSaveBtnDisabled: {
      backgroundColor: colors.surfaceTertiary,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    editSheetSaveText: {
      fontSize: 15,
      fontWeight: "700",
      color: "white",
    },
    editSheetSaveTextDisabled: {
      color: colors.textMuted,
    },

    // Date picker modal
    modalOverlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingBottom: 30,
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    modalTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
    },
    modalButton: {
      fontSize: 15,
      fontWeight: "600",
    },

    // Action modal (centered)
    actionModalOverlay: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(15, 23, 42, 0.55)",
      paddingHorizontal: 24,
    },
    actionModalContent: {
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.xxl,
      padding: 28,
      width: "100%",
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15,
      shadowRadius: 24,
      elevation: 10,
    },
    actionModalIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
      backgroundColor: colors.surfaceSecondary,
    },
    actionModalIconWarn: {
      backgroundColor: "#FEF3C7",
    },
    actionModalIconError: {
      backgroundColor: "#FEF2F2",
    },
    actionModalIconSuccess: {
      backgroundColor: "#F0FDF4",
    },
    actionModalTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
      textAlign: "center",
      marginBottom: 8,
    },
    actionModalMessage: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
      marginBottom: 24,
    },
    actionModalButtons: {
      width: "100%",
      gap: 10,
    },
    actionModalBtnSecondary: {
      paddingVertical: 13,
      borderRadius: THEME.radius.full,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    actionModalBtnSecondaryText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    actionModalBtnDanger: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 13,
      borderRadius: THEME.radius.full,
      backgroundColor: THEME.colors.error,
    },
    actionModalBtnDangerText: {
      fontSize: 15,
      fontWeight: "700",
      color: "white",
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
  });

const createCredentialStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    credentialCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      marginBottom: 12,
    },
    credentialEmail: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    passwordInputWrapper: {
      position: "relative" as const,
    },
    passwordInput: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 12,
      paddingRight: 44,
      fontSize: 15,
      color: colors.textPrimary,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    passwordToggle: {
      position: "absolute" as const,
      right: 12,
      top: 0,
      bottom: 0,
      justifyContent: "center" as const,
    },
  });
