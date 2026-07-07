import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { PlatformDatePicker } from "@/components/ui/PlatformDatePicker";
import {
  BookOpen,
  Calendar,
  Clock,
  ChevronDown,
  User,
  Trash2,
  Check,
  X as XIcon,
  FileText,
} from "lucide-react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import InlineDropdown from "@/components/ui/InlineDropdown";
import { FeedbackModal } from "@/components/ui";
import LessonPickerSheet from "@/components/LessonPickerSheet";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { FONTS } from "@/config/fonts";
import { useChild, useChildren } from "@/hooks/api/parent";
import { useSubjects } from "@/hooks/api/subjects";
import { useResources } from "@/hooks/api/resources";
import {
  useCreateCalendarEvent,
  useUpdateCalendarEvent,
  useDeleteCalendarEvent,
} from "@/hooks/api/calendar";
import { CalendarEvent } from "@/hooks/api/calendar/api";
import { useCreateLesson, useLesson } from "@/hooks/api/lessons";
import { Lesson } from "@/hooks/api/lessons/api";
import { useAppSelector } from "@/store/hooks";
import { Child } from "@/store/slices/childrenSlice";

interface CreateSelfDirectedSessionSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Pre-selected child — skips child picker when provided */
  childId?: string;
  /** When provided, the form is in edit mode */
  editEvent?: CalendarEvent;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function normalizeSubjectValue(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeLevelValue(value: string | null | undefined): string {
  if (!value) return "";
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

const MAX_SESSION_DURATION_MINUTES = 180;

function formatDuration(minutes: number): string {
  const safeMinutes = Math.max(0, minutes);
  const hours = Math.floor(safeMinutes / 60);
  const remaining = safeMinutes % 60;
  if (hours === 0) return `${remaining} min`;
  if (remaining === 0) return `${hours} h`;
  return `${hours} h ${remaining} min`;
}

export default function CreateSelfDirectedSessionSheet({
  visible,
  onClose,
  childId,
  editEvent,
}: CreateSelfDirectedSessionSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const isEdit = !!editEvent;

  const reduxChildren: Child[] = useAppSelector((s) => s.children.children);
  const { data: apiChildren = [] } = useChildren();
  // Prefer Redux when populated (richer fields like color); fall back to API
  const children: Child[] = useMemo(() => {
    if (reduxChildren.length > 0) return reduxChildren;
    return apiChildren.map((c) => ({
      id: c.id,
      name: c.name,
      dateOfBirth: c.dateOfBirth ?? "",
      grade: c.grade ?? "",
      avatar: c.avatarUrl ?? "",
      color: colors.accent,
      parentId: c.parentId,
      progress: 0,
      lessonsCompleted: 0,
      totalLessons: 0,
      weeklyActivity: 0,
      monthlyGrowth: 0,
    }));
  }, [reduxChildren, apiChildren, colors.accent]);
  const { data: subjects = [] } = useSubjects();
  const { data: resources = [] } = useResources({ status: "PUBLISHED" });

  const createMutation = useCreateCalendarEvent();
  const updateMutation = useUpdateCalendarEvent();
  const deleteMutation = useDeleteCalendarEvent();
  const createLessonMutation = useCreateLesson();

  // Form state
  const [selectedChildId, setSelectedChildId] = useState<string>(
    childId ?? editEvent?.childId ?? children[0]?.id ?? "",
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    editEvent?.subjectId ?? "",
  );
  const [date, setDate] = useState<Date>(
    editEvent
      ? new Date(editEvent.startTime)
      : (() => {
          const d = new Date();
          d.setSeconds(0, 0);
          return d;
        })(),
  );
  const [startTime, setStartTime] = useState<Date>(
    editEvent
      ? new Date(editEvent.startTime)
      : (() => {
          const d = new Date();
          d.setSeconds(0, 0);
          return d;
        })(),
  );
  const [endTime, setEndTime] = useState<Date>(
    editEvent?.endTime
      ? new Date(editEvent.endTime)
      : (() => {
          const d = new Date();
          d.setHours(d.getHours() + 1, 0, 0, 0);
          return d;
        })(),
  );
  const [description, setDescription] = useState<string>(
    editEvent?.description ?? "",
  );
  const [resourceIds, setResourceIds] = useState<string[]>(
    editEvent?.resources?.map((r) => r.id) ?? [],
  );
  const [feedbackModal, setFeedbackModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({
    visible: false,
    title: "",
    message: "",
  });
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const resolvedChildId =
    selectedChildId || childId || editEvent?.childId || "";
  const { data: apiChild } = useChild(resolvedChildId);

  // Pickers visibility (Android needs explicit show)
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  // Lesson mode state
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(
    editEvent?.lessonId ?? null,
  );
  const [lessonPickerVisible, setLessonPickerVisible] = useState(false);
  const [saveAsLesson, setSaveAsLesson] = useState(false);
  const [lessonName, setLessonName] = useState<string>("");

  const { data: loadedLesson } = useLesson(selectedLessonId ?? undefined);
  const isLessonMode = !!selectedLessonId;

  // When a lesson is picked or loaded, pre-fill form fields (subject + description)
  useEffect(() => {
    if (loadedLesson) {
      setSelectedSubjectId(loadedLesson.subjectId ?? "");
      setDescription(loadedLesson.description ?? "");
    }
  }, [loadedLesson]);

  const handleLessonPicked = (lesson: Lesson) => {
    setSelectedLessonId(lesson.id);
    setSaveAsLesson(false);
    setLessonName("");
  };

  const clearSelectedLesson = () => {
    setSelectedLessonId(null);
  };

  // Reset form when sheet opens / editEvent changes
  useEffect(() => {
    if (visible) {
      setSelectedChildId(
        childId ?? editEvent?.childId ?? children[0]?.id ?? "",
      );
      setSelectedSubjectId(editEvent?.subjectId ?? "");
      const start = editEvent
        ? new Date(editEvent.startTime)
        : (() => {
            const d = new Date();
            d.setSeconds(0, 0);
            return d;
          })();
      const end = editEvent?.endTime
        ? new Date(editEvent.endTime)
        : (() => {
            const d = new Date(start);
            d.setHours(d.getHours() + 1);
            return d;
          })();
      setDate(start);
      setStartTime(start);
      setEndTime(end);
      setDescription(editEvent?.description ?? "");
      setResourceIds(editEvent?.resources?.map((r) => r.id) ?? []);
      setSelectedLessonId(editEvent?.lessonId ?? null);
      setSaveAsLesson(false);
      setLessonName("");
      setFormError(null);
    }
  }, [visible, editEvent, childId, children]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId),
    [subjects, selectedSubjectId],
  );
  const selectedChild = useMemo(
    () => children.find((child) => child.id === selectedChildId),
    [children, selectedChildId],
  );
  const selectedChildName = selectedChild?.name ?? apiChild?.name;
  const selectedChildColor = selectedChild?.color ?? colors.accent;
  const selectedChildGrade = selectedChild?.grade ?? apiChild?.grade ?? "";
  const selectedChildGradeNormalized = useMemo(
    () => normalizeLevelValue(selectedChildGrade),
    [selectedChildGrade],
  );

  const autoTitle = selectedSubject
    ? `${selectedSubject.name} - Autonome`
    : "Session autonome";

  const childOptions = useMemo(() => {
    const options = children.map((child) => ({
      id: child.id,
      label: child.name,
      color: child.color,
    }));

    if (
      resolvedChildId &&
      selectedChildName &&
      !options.some((option) => option.id === resolvedChildId)
    ) {
      options.unshift({
        id: resolvedChildId,
        label: selectedChildName,
        color: selectedChildColor,
      });
    }

    return options;
  }, [children, resolvedChildId, selectedChildName, selectedChildColor]);

  const subjectOptions = useMemo(
    () =>
      subjects.map((subject) => ({
        id: subject.id,
        label: subject.name,
        color: subject.color,
      })),
    [subjects],
  );

  const selectedSubjectNameNormalized = useMemo(
    () =>
      selectedSubject?.name ? normalizeSubjectValue(selectedSubject.name) : "",
    [selectedSubject],
  );

  const subjectNameToId = useMemo(
    () =>
      new Map(
        subjects.map((subject) => [
          normalizeSubjectValue(subject.name),
          subject.id,
        ]),
      ),
    [subjects],
  );

  const subjectResourceCountById = useMemo(() => {
    const counts = new Map<string, number>();
    resources.forEach((resource) => {
      const rawSubject = resource.subject?.trim();
      if (!rawSubject) return;
      const normalized = normalizeSubjectValue(rawSubject);
      const subjectId = subjectNameToId.get(normalized) ?? rawSubject;
      counts.set(subjectId, (counts.get(subjectId) ?? 0) + 1);
    });
    return counts;
  }, [resources, subjectNameToId]);

  const filteredResources = useMemo(
    () =>
      resources.filter((resource) => {
        if (!selectedSubjectId) return false;
        const rawSubject = resource.subject?.trim();
        if (!rawSubject) return false;

        if (rawSubject === selectedSubjectId) return true;

        const normalized = normalizeSubjectValue(rawSubject);
        if (
          selectedSubjectNameNormalized &&
          normalized === selectedSubjectNameNormalized
        ) {
          return true;
        }

        return subjectNameToId.get(normalized) === selectedSubjectId;
      }),
    [
      resources,
      selectedSubjectId,
      selectedSubjectNameNormalized,
      subjectNameToId,
    ],
  );

  const resourceOptions = useMemo(
    () =>
      filteredResources.map((resource) => ({
        id: resource.id,
        label: resource.title,
        color: selectedSubject?.color,
      })),
    [filteredResources, selectedSubject?.color],
  );

  const resourceById = useMemo(
    () => new Map(filteredResources.map((resource) => [resource.id, resource])),
    [filteredResources],
  );

  const selectedResourceMismatchCount = useMemo(
    () =>
      resourceIds.reduce((count, id) => {
        const resource = resourceById.get(id);
        if (!resource?.grade) return count;
        const mismatch =
          !!selectedChildGradeNormalized &&
          normalizeLevelValue(resource.grade) !== selectedChildGradeNormalized;
        return mismatch ? count + 1 : count;
      }, 0),
    [resourceIds, resourceById, selectedChildGradeNormalized],
  );

  useEffect(() => {
    if (!selectedSubjectId) {
      setResourceIds((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const allowedResourceIds = new Set(filteredResources.map((r) => r.id));
    setResourceIds((prev) => {
      const next = prev.filter((id) => allowedResourceIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [selectedSubjectId, filteredResources]);

  const combinedStart = useMemo(() => {
    const d = new Date(date);
    d.setHours(startTime.getHours(), startTime.getMinutes(), 0, 0);
    return d;
  }, [date, startTime]);

  const combinedEnd = useMemo(() => {
    const d = new Date(date);
    d.setHours(endTime.getHours(), endTime.getMinutes(), 0, 0);
    return d;
  }, [date, endTime]);
  const sessionDurationMinutes = useMemo(
    () => Math.round((combinedEnd.getTime() - combinedStart.getTime()) / 60000),
    [combinedStart, combinedEnd],
  );
  const isDurationTooLong =
    sessionDurationMinutes > MAX_SESSION_DURATION_MINUTES;

  useEffect(() => {
    if (formError) setFormError(null);
  }, [
    combinedStart,
    combinedEnd,
    selectedSubjectId,
    selectedChildId,
    formError,
  ]);

  const isValid =
    !!selectedChildId && combinedStart < combinedEnd && !isDurationTooLong;


  const toUserErrorMessage = (error: unknown): string => {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (
      message.includes("overlap") ||
      message.includes("conflict") ||
      message.includes("time slot")
    ) {
      return "Ce créneau chevauche une autre session. Choisissez un autre horaire.";
    }
    if (
      message.includes("duration") ||
      message.includes("3 hours") ||
      message.includes("180")
    ) {
      return "La durée maximale d'une session est de 3 heures.";
    }
    return "Impossible de sauvegarder la session.";
  };

  const openErrorModal = (message: string) => {
    setFormError(message);
    setFeedbackModal({
      visible: true,
      title: message.includes("3 heures")
        ? "Durée invalide"
        : "Créneau indisponible",
      message,
    });
  };

  const handleSubmit = async () => {
    if (!isValid) return;
    try {
      // In manual mode: if "save as lesson" toggled, create the lesson first
      let lessonIdForEvent: string | null = selectedLessonId;
      if (
        !isLessonMode &&
        saveAsLesson &&
        lessonName.trim().length > 0 &&
        selectedSubjectId
      ) {
        const newLesson = await createLessonMutation.mutateAsync({
          title: lessonName.trim(),
          subjectId: selectedSubjectId,
          description: description || undefined,
        });
        lessonIdForEvent = newLesson.id;
      }

      if (isEdit && editEvent) {
        await updateMutation.mutateAsync({
          id: editEvent.id,
          body: {
            title: autoTitle,
            description: description || undefined,
            startTime: combinedStart.toISOString(),
            endTime: combinedEnd.toISOString(),
            type: "self_directed",
            subjectId: selectedSubjectId || undefined,
            resourceIds,
            lessonId: lessonIdForEvent,
          },
        });
      } else {
        await createMutation.mutateAsync({
          childId: selectedChildId,
          title: autoTitle,
          description: description || undefined,
          startTime: combinedStart.toISOString(),
          endTime: combinedEnd.toISOString(),
          type: "self_directed",
          subjectId: selectedSubjectId || undefined,
          resourceIds,
          lessonId: lessonIdForEvent ?? undefined,
        });
      }
      onClose();
    } catch (error) {
      openErrorModal(toUserErrorMessage(error));
    }
  };

  const handleDelete = () => {
    setDeleteConfirmVisible(true);
  };

  const confirmDelete = async () => {
    if (!editEvent) return;
    try {
      await deleteMutation.mutateAsync(editEvent.id);
      setDeleteConfirmVisible(false);
      onClose();
    } catch {
      setDeleteConfirmVisible(false);
      setFeedbackModal({
        visible: true,
        title: "Suppression impossible",
        message: "Impossible de supprimer la session.",
      });
    }
  };

  const isBusy =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title={isEdit ? "Modifier la session" : "Nouvelle session autonome"}
        subtitle="Planifiez une session d'apprentissage indépendante"
        maxHeight="92%"
        showCloseButton={false}
        footer={
          <View style={styles.footerRow}>
            {isEdit && (
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={handleDelete}
                disabled={isBusy}
              >
                <Trash2 size={18} color={colors.error ?? "#EF4444"} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={isBusy}
            >
              <Text style={styles.cancelBtnText}>Annuler</Text>
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <TouchableOpacity
                style={[
                  styles.submitBtn,
                  (!isValid || isBusy) && styles.submitBtnDisabled,
                ]}
                onPress={handleSubmit}
                disabled={!isValid || isBusy}
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {isEdit ? "Enregistrer" : "Créer"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        }
      >
        {formError ? (
          <View style={styles.formErrorBox}>
            <Text style={styles.formErrorText}>{formError}</Text>
          </View>
        ) : null}

        {/* Lesson picker / loaded lesson card */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Leçon</Text>
          {isLessonMode && loadedLesson ? (
            <View style={styles.lessonCard}>
              <View style={styles.lessonCardIcon}>
                <BookOpen size={18} color={colors.accent} />
              </View>
              <View style={styles.lessonCardBody}>
                <Text style={styles.lessonCardTitle} numberOfLines={1}>
                  {loadedLesson.title}
                </Text>
                <Text style={styles.lessonCardSubtitle} numberOfLines={1}>
                  {loadedLesson.materials.length > 0
                    ? `${loadedLesson.materials.length} contenu${
                        loadedLesson.materials.length > 1 ? "s" : ""
                      }`
                    : "Leçon chargée"}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.lessonCardClose}
                onPress={clearSelectedLesson}
                hitSlop={10}
              >
                <XIcon size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.lessonPickerBtn}
              onPress={() => setLessonPickerVisible(true)}
            >
              <BookOpen size={16} color={colors.accent} />
              <Text style={styles.lessonPickerBtnText}>
                Charger une leçon existante
              </Text>
              <ChevronDown size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
          <Text style={styles.helperText}>
            {isLessonMode
              ? "Le contenu de cette leçon est verrouillé. Ajoutez des ressources supplémentaires ci-dessous."
              : "Remplissez la session manuellement ou choisissez une leçon existante."}
          </Text>
        </View>

        {/* No children — empty state */}
        {!selectedChildId && children.length === 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Enfant</Text>
            <View style={styles.noChildrenBox}>
              <Text style={styles.noChildrenTitle}>Aucun enfant enregistré</Text>
              <Text style={styles.noChildrenText}>
                Ajoutez un enfant avant de planifier une session.
              </Text>
              <TouchableOpacity
                style={styles.noChildrenBtn}
                onPress={() => {
                  onClose();
                  router.push("/(tabs)/children-tab");
                }}
              >
                <Text style={styles.noChildrenBtnText}>Ajouter un enfant</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Child target */}
        {(!!selectedChildId || children.length > 0) && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Enfant</Text>
            <InlineDropdown
              leftIcon={<User size={16} color={selectedChildColor} />}
              valueText={selectedChildName ?? "Enfant"}
              options={childOptions}
              selectedIds={selectedChildId ? [selectedChildId] : []}
              onChangeSelectedIds={() => undefined}
              readOnly
              renderTriggerContent={() => (
                <View style={styles.dropdownTriggerContent}>
                  <View
                    style={[
                      styles.childAvatar,
                      { backgroundColor: selectedChildColor + "22" },
                    ]}
                  >
                    <Text
                      style={[
                        styles.childAvatarText,
                        { color: selectedChildColor },
                      ]}
                    >
                      {(selectedChildName ?? "E").charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.dropdownTextWrap}>
                    <Text style={styles.dropdownPrimary} numberOfLines={1}>
                      {selectedChildName ?? "Enfant"}
                    </Text>
                    <Text style={styles.dropdownSecondary}>
                      Niveau: {selectedChildGrade || "Non précisé"} • Cible non
                      modifiable
                    </Text>
                  </View>
                </View>
              )}
            />
            <Text style={styles.helperText}>
              Cette session sera créée pour cet enfant.
            </Text>
          </View>
        )}

        {/* Subject picker */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Matière</Text>
          <InlineDropdown
            leftIcon={
              <BookOpen
                size={16}
                color={selectedSubject?.color ?? colors.textMuted}
              />
            }
            valueText={selectedSubject?.name ?? "Aucune"}
            options={subjectOptions}
            selectedIds={selectedSubjectId ? [selectedSubjectId] : []}
            onChangeSelectedIds={(ids) => setSelectedSubjectId(ids[0] ?? "")}
            noneOptionLabel="Aucune"
            renderTriggerContent={() => (
              <View style={styles.dropdownTriggerContent}>
                <View
                  style={[
                    styles.subjectDot,
                    {
                      backgroundColor:
                        selectedSubject?.color ?? colors.surfaceTertiary,
                    },
                  ]}
                />
                <View style={styles.dropdownTextWrap}>
                  <Text
                    style={[
                      styles.dropdownPrimary,
                      selectedSubject && { color: selectedSubject.color },
                    ]}
                    numberOfLines={1}
                  >
                    {selectedSubject?.name ?? "Aucune matière"}
                  </Text>
                  <Text style={styles.dropdownSecondary}>
                    {selectedSubjectId
                      ? `${subjectResourceCountById.get(selectedSubjectId) ?? 0} ressource${(subjectResourceCountById.get(selectedSubjectId) ?? 0) > 1 ? "s" : ""} disponible${(subjectResourceCountById.get(selectedSubjectId) ?? 0) > 1 ? "s" : ""}`
                      : "Optionnel"}
                  </Text>
                </View>
              </View>
            )}
            renderNoneOptionContent={() => (
              <View style={styles.dropdownTextWrap}>
                <Text style={styles.dropdownPrimary}>Aucune matière</Text>
                <Text style={styles.dropdownSecondary}>
                  Session autonome générale
                </Text>
              </View>
            )}
            renderOptionContent={(option) => {
              const count = subjectResourceCountById.get(option.id) ?? 0;
              return (
                <View style={styles.dropdownOptionContent}>
                  <View
                    style={[
                      styles.subjectDot,
                      { backgroundColor: option.color ?? colors.textMuted },
                    ]}
                  />
                  <View style={styles.dropdownTextWrap}>
                    <Text
                      style={[
                        styles.dropdownPrimary,
                        option.color && { color: option.color },
                      ]}
                      numberOfLines={1}
                    >
                      {option.label}
                    </Text>
                    <Text style={styles.dropdownSecondary}>
                      {count} ressource{count > 1 ? "s" : ""}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
        </View>

        {/* Date */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Date</Text>
          <TouchableOpacity
            style={styles.fieldRow}
            onPress={() => setShowDatePicker(true)}
          >
            <Calendar size={16} color={colors.textMuted} />
            <Text style={styles.fieldValue}>{formatDate(date)}</Text>
            <ChevronDown size={16} color={colors.textMuted} />
          </TouchableOpacity>
          {showDatePicker && (
            <PlatformDatePicker
              value={date}
              mode="date"
              onChange={setDate}
              onClose={() => setShowDatePicker(false)}
              minimumDate={new Date()}
              locale="fr-FR"
            />
          )}
        </View>

        {/* Time range */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Horaire</Text>
          <View style={styles.timeRow}>
            <TouchableOpacity
              style={[styles.fieldRow, { flex: 1 }]}
              onPress={() => setShowStartPicker(true)}
            >
              <Clock size={16} color={colors.textMuted} />
              <Text style={styles.fieldValue}>{formatTime(startTime)}</Text>
            </TouchableOpacity>
            <Text style={styles.timeSep}>→</Text>
            <TouchableOpacity
              style={[styles.fieldRow, { flex: 1 }]}
              onPress={() => setShowEndPicker(true)}
            >
              <Clock size={16} color={colors.textMuted} />
              <Text style={styles.fieldValue}>{formatTime(endTime)}</Text>
            </TouchableOpacity>
          </View>
          {combinedStart >= combinedEnd && (
            <Text style={styles.errorText}>
              L&apos;heure de fin doit être après le début
            </Text>
          )}
          {isDurationTooLong && (
            <Text style={styles.errorText}>
              La durée maximale est de 3 heures
            </Text>
          )}
          {showStartPicker && (
            <PlatformDatePicker
              value={startTime}
              mode="time"
              onChange={setStartTime}
              onClose={() => setShowStartPicker(false)}
              locale="fr-FR"
            />
          )}
          {showEndPicker && (
            <PlatformDatePicker
              value={endTime}
              mode="time"
              onChange={setEndTime}
              onClose={() => setShowEndPicker(false)}
              locale="fr-FR"
            />
          )}
        </View>

        {/* Session duration */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Durée de la session</Text>
          <View
            style={[
              styles.durationCard,
              isDurationTooLong && styles.durationCardError,
            ]}
          >
            <Text
              style={[
                styles.durationValue,
                isDurationTooLong && styles.durationValueError,
              ]}
            >
              {formatDuration(sessionDurationMinutes)}
            </Text>
            <Text style={styles.durationHint}>
              Maximum autorisé: {formatDuration(MAX_SESSION_DURATION_MINUTES)}
            </Text>
          </View>
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Description (optionnel)</Text>
          <TextInput
            style={[styles.descInput, isLessonMode && styles.descInputLocked]}
            placeholder="Notes, objectifs..."
            placeholderTextColor={colors.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            editable={!isLessonMode}
          />
        </View>

        {/* Lesson materials (read-only, shown only in lesson mode) */}
        {isLessonMode && loadedLesson && loadedLesson.materials.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Contenu de la leçon</Text>
            <View style={styles.materialsList}>
              {loadedLesson.materials.map((m) => (
                <View key={m.id} style={styles.materialItem}>
                  <FileText size={14} color={colors.textSecondary} />
                  <Text style={styles.materialItemText} numberOfLines={1}>
                    {m.title}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* Resources */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            {isLessonMode ? "Ressources supplémentaires" : "Ressources"}
          </Text>
          <InlineDropdown
            leftIcon={<BookOpen size={16} color={colors.textMuted} />}
            valueText={
              !selectedSubjectId
                ? "Sélectionnez d'abord une matière"
                : resourceIds.length === 0
                  ? "Ajouter des ressources"
                  : `${resourceIds.length} ressource${resourceIds.length > 1 ? "s" : ""} sélectionnée${resourceIds.length > 1 ? "s" : ""}`
            }
            options={resourceOptions}
            selectedIds={resourceIds}
            onChangeSelectedIds={setResourceIds}
            multiple
            disabled={!selectedSubjectId}
            emptyText="Aucune ressource pour cette matière"
            renderTriggerContent={({ selectedOptions }) => (
              <View style={styles.dropdownTriggerContent}>
                <BookOpen size={16} color={colors.textMuted} />
                <View style={styles.dropdownTextWrap}>
                  <Text style={styles.dropdownPrimary} numberOfLines={1}>
                    {!selectedSubjectId
                      ? "Sélectionnez d'abord une matière"
                      : selectedOptions.length === 0
                        ? "Ajouter des ressources"
                        : `${selectedOptions.length} ressource${selectedOptions.length > 1 ? "s" : ""} sélectionnée${selectedOptions.length > 1 ? "s" : ""}`}
                  </Text>
                  <Text style={styles.dropdownSecondary} numberOfLines={1}>
                    {selectedSubject?.name
                      ? `Matière: ${selectedSubject.name}`
                      : "Aucune matière sélectionnée"}
                  </Text>
                  {!!selectedResourceMismatchCount && (
                    <Text style={styles.dropdownWarningText} numberOfLines={1}>
                      {selectedResourceMismatchCount} ressource
                      {selectedResourceMismatchCount > 1 ? "s" : ""} hors niveau
                    </Text>
                  )}
                </View>
              </View>
            )}
            renderOptionContent={(option, { selected }) => {
              const resource = resourceById.get(option.id);
              const resourceLevel = resource?.grade?.trim() || "Non précisé";
              const isLevelMismatch =
                !!selectedChildGradeNormalized &&
                !!resource?.grade &&
                normalizeLevelValue(resource.grade) !==
                  selectedChildGradeNormalized;
              return (
                <View style={styles.dropdownTextWrap}>
                  <Text style={styles.dropdownPrimary} numberOfLines={1}>
                    {option.label}
                  </Text>
                  <View style={styles.dropdownMetaRow}>
                    <Text
                      style={[
                        styles.dropdownSecondary,
                        isLevelMismatch && styles.dropdownWarningText,
                      ]}
                      numberOfLines={1}
                    >
                      Niveau: {resourceLevel}
                      {resource?.type ? ` • ${resource.type}` : ""}
                      {selected ? " • Sélectionnée" : ""}
                    </Text>
                    {isLevelMismatch && (
                      <Text style={styles.warningBadge}>Hors niveau</Text>
                    )}
                  </View>
                </View>
              );
            }}
          />
        </View>

        {/* Save as lesson toggle — only in manual mode (not edit, not lesson mode) */}
        {!isLessonMode && !isEdit ? (
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.saveLessonToggleRow}
              onPress={() => setSaveAsLesson((v) => !v)}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.checkbox,
                  saveAsLesson && styles.checkboxChecked,
                ]}
              >
                {saveAsLesson ? <Check size={12} color="#fff" /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.saveLessonToggleTitle}>
                  Sauvegarder comme leçon réutilisable
                </Text>
                <Text style={styles.saveLessonToggleHint}>
                  Réutilisable plus tard pour d&apos;autres sessions
                </Text>
              </View>
            </TouchableOpacity>
            {saveAsLesson ? (
              <TextInput
                style={[styles.descInput, { marginTop: 10, minHeight: 44 }]}
                placeholder="Nom de la leçon"
                placeholderTextColor={colors.textMuted}
                value={lessonName}
                onChangeText={setLessonName}
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <LessonPickerSheet
        visible={lessonPickerVisible}
        onClose={() => setLessonPickerVisible(false)}
        onSelect={handleLessonPicked}
        childGrade={selectedChildGrade || undefined}
      />

      <FeedbackModal
        visible={feedbackModal.visible}
        type="error"
        title={feedbackModal.title}
        message={feedbackModal.message}
        onDismiss={() =>
          setFeedbackModal((prev) => ({
            ...prev,
            visible: false,
          }))
        }
      />

      <FeedbackModal
        visible={deleteConfirmVisible}
        type="warning"
        title="Supprimer la session ?"
        message="Cette action est irréversible."
        primaryLabel="Supprimer"
        onPrimaryPress={confirmDelete}
        dismissLabel="Annuler"
        onDismiss={() => setDeleteConfirmVisible(false)}
      />
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    section: { marginBottom: 20 },
    sectionLabel: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      marginBottom: 8,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    helperText: {
      marginTop: 6,
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
    },
    formErrorBox: {
      backgroundColor: (colors.error ?? "#EF4444") + "14",
      borderColor: (colors.error ?? "#EF4444") + "55",
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 14,
    },
    formErrorText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.error ?? "#EF4444",
      lineHeight: 18,
    },
    dropdownTriggerContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    dropdownOptionContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    dropdownTextWrap: {
      flex: 1,
    },
    dropdownPrimary: {
      fontSize: 14,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    dropdownSecondary: {
      marginTop: 2,
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
    },
    dropdownMetaRow: {
      marginTop: 2,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    dropdownWarningText: {
      color: colors.warning ?? "#B45309",
      fontWeight: "600",
    },
    warningBadge: {
      fontSize: 10,
      fontFamily: FONTS.secondary,
      fontWeight: "700",
      color: colors.warning ?? "#B45309",
      backgroundColor: (colors.warning ?? "#F59E0B") + "1F",
      borderWidth: 1,
      borderColor: (colors.warning ?? "#F59E0B") + "55",
      borderRadius: 999,
      paddingHorizontal: 6,
      paddingVertical: 2,
      overflow: "hidden",
    },
    subjectDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    childAvatar: {
      width: 22,
      height: 22,
      borderRadius: 11,
      justifyContent: "center",
      alignItems: "center",
    },
    childAvatarText: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      fontWeight: "700",
    },
    fieldRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    fieldValue: {
      flex: 1,
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
    },
    timeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    timeSep: {
      fontSize: 16,
      color: colors.textMuted,
      fontFamily: FONTS.secondary,
    },
    errorText: {
      fontSize: 12,
      color: "#EF4444",
      fontFamily: FONTS.secondary,
      marginTop: 6,
    },
    durationCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    durationCardError: {
      borderColor: (colors.error ?? "#EF4444") + "88",
      backgroundColor: (colors.error ?? "#EF4444") + "12",
    },
    durationValue: {
      fontSize: 18,
      fontFamily: FONTS.fredoka,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    durationValueError: {
      color: colors.error ?? "#EF4444",
    },
    durationHint: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
    },
    descInput: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
      minHeight: 80,
    },
    descInputLocked: {
      opacity: 0.6,
    },
    lessonCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.accent + "55",
      backgroundColor: colors.accentLight,
    },
    lessonCardIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    lessonCardBody: { flex: 1 },
    lessonCardTitle: {
      fontSize: 14,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    lessonCardSubtitle: {
      marginTop: 2,
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
    },
    lessonCardClose: {
      width: 28,
      height: 28,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    lessonPickerBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.accent + "88",
      backgroundColor: colors.accentLight,
    },
    lessonPickerBtnText: {
      flex: 1,
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.accent,
      fontWeight: "600",
    },
    materialsList: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 6,
    },
    materialItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 4,
    },
    materialItemText: {
      flex: 1,
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
    },
    saveLessonToggleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
    },
    checkbox: {
      width: 20,
      height: 20,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
    },
    checkboxChecked: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    saveLessonToggleTitle: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    saveLessonToggleHint: {
      marginTop: 2,
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
    },
    footerRow: { flexDirection: "row", gap: 10, flex: 1 },
    deleteBtn: {
      width: 46,
      height: 46,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
    },
    cancelBtn: {
      flex: 1,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 14,
      alignItems: "center",
    },
    cancelBtnText: {
      fontSize: 15,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
    },
    submitBtn: {
      flex: 2,
      backgroundColor: colors.accent,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: "center",
    },
    submitBtnDisabled: { opacity: 0.4 },
    submitBtnText: {
      color: "#fff",
      fontSize: 15,
      fontFamily: FONTS.secondary,
    },
    validationHint: {
      marginTop: 6,
      fontSize: 12,
      color: "#EF4444",
      fontFamily: FONTS.secondary,
      textAlign: "center",
    },
    noChildrenBox: {
      padding: 16,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      gap: 8,
    },
    noChildrenTitle: {
      fontSize: 14,
      fontFamily: FONTS.fredoka,
      color: colors.textPrimary,
    },
    noChildrenText: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      textAlign: "center",
    },
    noChildrenBtn: {
      marginTop: 8,
      backgroundColor: colors.accent,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
    },
    noChildrenBtnText: {
      color: "#fff",
      fontSize: 13,
      fontFamily: FONTS.secondary,
    },
  });
