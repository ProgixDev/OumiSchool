import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StatusBar,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  GraduationCap,
} from "lucide-react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { FeedbackModal } from "@/components/ui";
import CreateEditLessonSheet from "@/components/CreateEditLessonSheet";
import {
  useMyLessons,
  useDeleteLesson,
  useLessonUsage,
} from "@/hooks/api/lessons";
import { Lesson } from "@/hooks/api/lessons/api";
import { useSubjectMap } from "@/hooks/api/subjects";

interface LessonsManagementViewProps {
  headerLabel: string;
}

export default function LessonsManagementView({
  headerLabel,
}: LessonsManagementViewProps) {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data: lessons = [], isLoading } = useMyLessons();
  const deleteMutation = useDeleteLesson();
  const subjectMap = useSubjectMap();

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | undefined>();
  const [pendingDeleteLessonId, setPendingDeleteLessonId] = useState<
    string | null
  >(null);
  const [feedbackModal, setFeedbackModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({ visible: false, title: "", message: "" });

  // Pre-fetch usage for the lesson we're about to delete
  const { data: deleteTargetUsage } = useLessonUsage(
    pendingDeleteLessonId ?? undefined,
  );

  const openCreate = () => {
    setEditingLesson(undefined);
    setSheetVisible(true);
  };

  const openEdit = (lesson: Lesson) => {
    setEditingLesson(lesson);
    setSheetVisible(true);
  };

  const confirmDelete = async (lesson: Lesson) => {
    try {
      await deleteMutation.mutateAsync(lesson.id);
    } catch (err: unknown) {
      setFeedbackModal({
        visible: true,
        title: "Erreur",
        message:
          err instanceof Error
            ? err.message
            : "Impossible de supprimer la leçon",
      });
    }
  };

  const handleDelete = (lesson: Lesson) => {
    setPendingDeleteLessonId(lesson.id);
    setTimeout(() => {
      const count = deleteTargetUsage?.calendarEventCount ?? 0;
      const message =
        count > 0
          ? `Cette leçon est utilisée dans ${count} session${
              count > 1 ? "s" : ""
            } planifiée${
              count > 1 ? "s" : ""
            }. La supprimer retirera le lien.\n\nContinuer ?`
          : `Supprimer définitivement « ${lesson.title} » ?`;
      Alert.alert("Supprimer la leçon", message, [
        {
          text: "Annuler",
          style: "cancel",
          onPress: () => setPendingDeleteLessonId(null),
        },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => {
            setPendingDeleteLessonId(null);
            confirmDelete(lesson);
          },
        },
      ]);
    }, 150);
  };

  const renderLessonCard = (lesson: Lesson, index: number) => {
    const subject = subjectMap.get(lesson.subjectId);
    const subjectName = subject?.name ?? lesson.subjectId;
    const subjectColor = subject?.color ?? colors.accent;

    return (
      <Animated.View
        key={lesson.id}
        entering={FadeInDown.delay(index * 40).springify()}
      >
        <TouchableOpacity
          style={styles.lessonCard}
          onPress={() => openEdit(lesson)}
          activeOpacity={0.75}
        >
          <View
            style={[
              styles.lessonIcon,
              { backgroundColor: subjectColor + "22" },
            ]}
          >
            <BookOpen size={20} color={subjectColor} />
          </View>
          <View style={styles.lessonBody}>
            <Text style={styles.lessonTitle} numberOfLines={1}>
              {lesson.title}
            </Text>
            {lesson.description ? (
              <Text style={styles.lessonDescription} numberOfLines={2}>
                {lesson.description}
              </Text>
            ) : null}
            <View style={styles.lessonMeta}>
              <View
                style={[
                  styles.subjectBadge,
                  { backgroundColor: subjectColor + "15" },
                ]}
              >
                <Text
                  style={[styles.subjectBadgeText, { color: subjectColor }]}
                >
                  {subjectName}
                </Text>
              </View>
              {lesson.grade ? (
                <View style={styles.gradeBadge}>
                  <GraduationCap size={11} color={colors.textSecondary} />
                  <Text style={styles.gradeBadgeText}>{lesson.grade}</Text>
                </View>
              ) : null}
              {lesson.materials.length > 0 ? (
                <Text style={styles.materialCount}>
                  {lesson.materials.length} ressource
                  {lesson.materials.length > 1 ? "s" : ""}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={styles.cardActions}>
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                openEdit(lesson);
              }}
              style={styles.cardActionBtn}
              hitSlop={8}
            >
              <Pencil size={16} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                handleDelete(lesson);
              }}
              style={styles.cardActionBtn}
              hitSlop={8}
            >
              <Trash2 size={16} color={colors.error} />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor={colors.surface}
      />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.headerBtn}
          hitSlop={10}
        >
          <ArrowLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerLabel}>{headerLabel}</Text>
          <Text style={styles.headerTitle}>Mes leçons</Text>
        </View>
        <TouchableOpacity
          onPress={openCreate}
          style={[styles.headerBtn, styles.headerBtnAccent]}
          hitSlop={10}
        >
          <Plus size={20} color={colors.accent} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : lessons.length === 0 ? (
        <View style={styles.center}>
          <BookOpen size={48} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>Aucune leçon</Text>
          <Text style={styles.emptyText}>
            Créez votre première leçon réutilisable pour la planifier plus tard.
          </Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={openCreate}>
            <Plus size={16} color="#fff" />
            <Text style={styles.emptyBtnText}>Créer une leçon</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {lessons.map((l, i) => renderLessonCard(l, i))}
          <View style={{ height: 32 }} />
        </ScrollView>
      )}

      <CreateEditLessonSheet
        visible={sheetVisible}
        onClose={() => {
          setSheetVisible(false);
          setEditingLesson(undefined);
        }}
        lesson={editingLesson}
      />

      <FeedbackModal
        visible={feedbackModal.visible}
        type="error"
        title={feedbackModal.title}
        message={feedbackModal.message}
        onDismiss={() =>
          setFeedbackModal({ visible: false, title: "", message: "" })
        }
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
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },
    headerBtnAccent: {
      backgroundColor: colors.accentLight,
    },
    headerTitleWrap: { flex: 1 },
    headerLabel: {
      fontSize: 10,
      fontFamily: FONTS.secondary,
      letterSpacing: 1.2,
      color: colors.textMuted,
    },
    headerTitle: {
      fontSize: 20,
      fontFamily: FONTS.primary,
      color: colors.textPrimary,
    },
    scroll: { flex: 1 },
    scrollContent: {
      padding: 16,
      gap: 10,
    },
    lessonCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
      marginBottom: 10,
    },
    lessonIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    lessonBody: { flex: 1 },
    lessonTitle: {
      fontSize: 15,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
      fontWeight: "600",
    },
    lessonDescription: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      marginTop: 3,
      lineHeight: 16,
    },
    lessonMeta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 8,
      flexWrap: "wrap",
    },
    subjectBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    subjectBadgeText: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
    },
    gradeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    gradeBadgeText: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    materialCount: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
    },
    cardActions: {
      flexDirection: "row",
      gap: 4,
    },
    cardActionBtn: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      paddingHorizontal: 32,
    },
    emptyTitle: {
      fontSize: 18,
      fontFamily: FONTS.primary,
      color: colors.textPrimary,
      marginTop: 8,
    },
    emptyText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 18,
    },
    emptyBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: colors.accent,
      marginTop: 12,
    },
    emptyBtnText: {
      color: "#fff",
      fontSize: 14,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
    },
  });
