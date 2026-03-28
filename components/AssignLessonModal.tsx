import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
} from "react-native";
import Animated, { FadeInDown, FadeIn } from "react-native-reanimated";
import {
  X,
  Search,
  CheckCircle2,
  Circle,
  BookOpen,
  Clock,
  Filter,
} from "lucide-react-native";

import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { FONTS } from "@/config/fonts";
import { useAllLessons } from "@/hooks/api/lessons";
import { useSubjectMap } from "@/hooks/api/subjects";

interface AssignLessonModalProps {
  visible: boolean;
  onClose: () => void;
  onAssign: (lessonIds: string[]) => void;
  assignedLessonIds: string[];
}

export default function AssignLessonModal({
  visible,
  onClose,
  onAssign,
  assignedLessonIds,
}: AssignLessonModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { data: apiLessons = [], isLoading } = useAllLessons();
  const subjectMap = useSubjectMap();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("Tous");
  const [selectedLessons, setSelectedLessons] = useState<string[]>([]);

  const lessons = useMemo(() => {
    return apiLessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      description: lesson.description ?? "",
      duration: lesson.duration ?? "",
      isAssigned: assignedLessonIds.includes(lesson.id),
      subjectId: lesson.subjectId,
    }));
  }, [apiLessons, assignedLessonIds]);

  const subjects = useMemo(() => {
    const uniqueSubjects = Array.from(new Set(lessons.map((l) => l.subjectId)));
    return ["Tous", ...uniqueSubjects];
  }, [lessons]);

  const filteredLessons = useMemo(() => {
    return lessons.filter((lesson) => {
      const matchesSearch =
        searchQuery === "" ||
        lesson.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        lesson.description.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesSubject =
        selectedSubject === "Tous" || lesson.subjectId === selectedSubject;

      return matchesSearch && matchesSubject;
    });
  }, [lessons, searchQuery, selectedSubject]);

  const toggleLesson = (lessonId: string, isAssigned: boolean) => {
    if (isAssigned) return;

    setSelectedLessons((prev) =>
      prev.includes(lessonId)
        ? prev.filter((id) => id !== lessonId)
        : [...prev, lessonId],
    );
  };

  const handleAssign = () => {
    if (selectedLessons.length > 0) {
      onAssign(selectedLessons);
      setSelectedLessons([]);
      setSearchQuery("");
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <Animated.View
          entering={FadeIn.duration(200)}
          style={styles.modalContent}
        >
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Assigner des leçons</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <X size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Barre de recherche */}
            <View style={styles.searchContainer}>
              <Search size={16} color={colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Rechercher une leçon..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholderTextColor={colors.textMuted}
              />
              <Filter size={16} color={colors.textMuted} />
            </View>

            {/* Filtres */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filtersContainer}
              contentContainerStyle={styles.filtersContent}
            >
              {subjects.map((subject) => (
                <TouchableOpacity
                  key={subject}
                  style={[
                    styles.filterChip,
                    selectedSubject === subject && styles.filterChipActive,
                  ]}
                  onPress={() => setSelectedSubject(subject)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selectedSubject === subject &&
                        styles.filterChipTextActive,
                    ]}
                  >
                    {subject === "Tous"
                      ? "Tous"
                      : (subjectMap.get(subject)?.name ?? subject)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Liste des leçons */}
            <View style={styles.lessonsSection}>
              {isLoading ? (
                <ActivityIndicator
                  size="large"
                  color={colors.accent}
                  style={{ marginTop: 32 }}
                />
              ) : (
                <>
                  <Text style={styles.lessonsCount}>
                    {filteredLessons.length} leçon
                    {filteredLessons.length > 1 ? "s" : ""}
                  </Text>

                  {filteredLessons.map((lesson) => {
                    const isSelected = selectedLessons.includes(lesson.id);
                    const isDisabled = lesson.isAssigned;

                    return (
                      <TouchableOpacity
                        key={lesson.id}
                        style={[
                          styles.lessonCard,
                          isDisabled && styles.lessonCardDisabled,
                          isSelected && styles.lessonCardSelected,
                        ]}
                        onPress={() => toggleLesson(lesson.id, isDisabled)}
                        disabled={isDisabled}
                      >
                        <View style={styles.lessonCheckbox}>
                          {isSelected ? (
                            <CheckCircle2 size={20} color={colors.accent} />
                          ) : (
                            <Circle
                              size={20}
                              color={
                                isDisabled ? colors.border : colors.divider
                              }
                            />
                          )}
                        </View>

                        <View style={styles.lessonContent}>
                          <Text
                            style={[
                              styles.lessonTitle,
                              isDisabled && styles.lessonTitleDisabled,
                            ]}
                          >
                            {lesson.title}
                          </Text>
                          {lesson.description ? (
                            <Text
                              style={[
                                styles.lessonDescription,
                                isDisabled && styles.lessonDescriptionDisabled,
                              ]}
                            >
                              {lesson.description}
                            </Text>
                          ) : null}

                          {lesson.duration ? (
                            <View style={styles.lessonMeta}>
                              <Clock size={12} color={colors.textMuted} />
                              <Text style={styles.durationText}>
                                {lesson.duration}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        {isDisabled && (
                          <View style={styles.assignedBadge}>
                            <Text style={styles.assignedBadgeText}>
                              Assignée
                            </Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </>
              )}
            </View>
          </ScrollView>

          {/* Bouton d'assignation */}
          {selectedLessons.length > 0 && (
            <Animated.View
              entering={FadeInDown.duration(300)}
              style={styles.actionBar}
            >
              <TouchableOpacity
                style={styles.assignButton}
                onPress={handleAssign}
              >
                <BookOpen size={18} color="white" />
                <Text style={styles.assignButtonText}>
                  Assigner {selectedLessons.length} leçon
                  {selectedLessons.length > 1 ? "s" : ""}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    modalContainer: {
      flex: 1,
      justifyContent: "flex-end",
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: "90%",
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    modalTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    scrollContent: {
      padding: 20,
      paddingBottom: 100,
    },

    // Search
    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 10,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      gap: 10,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: colors.textPrimary,
    },

    // Filters
    filtersContainer: {
      marginBottom: 20,
    },
    filtersContent: {
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    filterChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    filterChipText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    filterChipTextActive: {
      color: "white",
    },

    // Lessons
    lessonsSection: {
      marginBottom: 20,
    },
    lessonsCount: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 12,
    },
    lessonCard: {
      flexDirection: "row",
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    lessonCardDisabled: {
      backgroundColor: colors.surfaceSecondary,
      opacity: 0.7,
    },
    lessonCardSelected: {
      borderColor: colors.accent,
    },
    lessonCheckbox: {
      marginRight: 12,
      justifyContent: "center",
    },
    lessonContent: {
      flex: 1,
    },
    lessonTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 4,
    },
    lessonTitleDisabled: {
      color: colors.textMuted,
    },
    lessonDescription: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 8,
      lineHeight: 16,
    },
    lessonDescriptionDisabled: {
      color: colors.divider,
    },
    lessonMeta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    durationText: {
      fontSize: 11,
      color: colors.textSecondary,
    },
    assignedBadge: {
      position: "absolute",
      top: 8,
      right: 8,
      backgroundColor: colors.surfaceTertiary,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
    },
    assignedBadgeText: {
      fontSize: 9,
      color: colors.textSecondary,
      fontWeight: "600",
    },

    // Action Bar
    actionBar: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      padding: 16,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceTertiary,
    },
    assignButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accent,
      borderRadius: 30,
      padding: 14,
      gap: 8,
    },
    assignButtonText: {
      fontSize: 15,
      fontWeight: "600",
      color: "white",
    },
  });
