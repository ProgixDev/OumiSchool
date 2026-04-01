import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { PlatformDatePicker } from "@/components/ui/PlatformDatePicker";
import {
  BookOpen,
  Calendar,
  Clock,
  ChevronDown,
  Trash2,
} from "lucide-react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import ResourcePickerSheet from "@/components/ResourcePickerSheet";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { FONTS } from "@/config/fonts";
import { useSubjects } from "@/hooks/api/subjects";
import {
  useCreateCalendarEvent,
  useUpdateCalendarEvent,
  useDeleteCalendarEvent,
} from "@/hooks/api/calendar";
import { CalendarEvent } from "@/hooks/api/calendar/api";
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

export default function CreateSelfDirectedSessionSheet({
  visible,
  onClose,
  childId,
  editEvent,
}: CreateSelfDirectedSessionSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isEdit = !!editEvent;

  const children: Child[] = useAppSelector((s) => s.children.children);
  const { data: subjects = [] } = useSubjects();

  const createMutation = useCreateCalendarEvent();
  const updateMutation = useUpdateCalendarEvent();
  const deleteMutation = useDeleteCalendarEvent();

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
  const [showResourcePicker, setShowResourcePicker] = useState(false);

  // Pickers visibility (Android needs explicit show)
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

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
    }
  }, [visible, editEvent?.id, childId, children]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId),
    [subjects, selectedSubjectId],
  );

  const autoTitle = selectedSubject
    ? `${selectedSubject.name} - Autonome`
    : "Session autonome";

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

  const isValid = !!selectedChildId && combinedStart < combinedEnd;

  const handleSubmit = async () => {
    if (!isValid) return;
    try {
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
        });
      }
      onClose();
    } catch {
      Alert.alert("Erreur", "Impossible de sauvegarder la session.");
    }
  };

  const handleDelete = () => {
    if (!editEvent) return;
    Alert.alert(
      "Supprimer la session",
      "Cette action est irréversible. Continuer ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteMutation.mutateAsync(editEvent.id);
              onClose();
            } catch {
              Alert.alert("Erreur", "Impossible de supprimer la session.");
            }
          },
        },
      ],
    );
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
        }
      >
        {/* Child selector (only if childId not provided) */}
        {!childId && children.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Enfant</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {children.map((child) => {
                const active = selectedChildId === child.id;
                return (
                  <TouchableOpacity
                    key={child.id}
                    style={[
                      styles.childChip,
                      active && {
                        backgroundColor: child.color + "22",
                        borderColor: child.color,
                      },
                    ]}
                    onPress={() => setSelectedChildId(child.id)}
                  >
                    <View
                      style={[
                        styles.childAvatar,
                        { backgroundColor: child.color },
                      ]}
                    >
                      <Text style={styles.childAvatarText}>
                        {child.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.childChipText,
                        active && { color: child.color },
                      ]}
                    >
                      {child.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Subject picker */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Matière</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <TouchableOpacity
              style={[styles.chip, !selectedSubjectId && styles.chipActive]}
              onPress={() => setSelectedSubjectId("")}
            >
              <Text
                style={[
                  styles.chipText,
                  !selectedSubjectId && styles.chipTextActive,
                ]}
              >
                Aucune
              </Text>
            </TouchableOpacity>
            {subjects.map((subject) => {
              const active = selectedSubjectId === subject.id;
              return (
                <TouchableOpacity
                  key={subject.id}
                  style={[
                    styles.chip,
                    active && {
                      backgroundColor: subject.color + "22",
                      borderColor: subject.color,
                    },
                  ]}
                  onPress={() => setSelectedSubjectId(subject.id)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      active && { color: subject.color },
                    ]}
                  >
                    {subject.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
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
              L'heure de fin doit être après le début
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

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Description (optionnel)</Text>
          <TextInput
            style={styles.descInput}
            placeholder="Notes, objectifs..."
            placeholderTextColor={colors.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
        </View>

        {/* Resources */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Ressources</Text>
          <TouchableOpacity
            style={styles.fieldRow}
            onPress={() => setShowResourcePicker(true)}
          >
            <BookOpen size={16} color={colors.textMuted} />
            <Text style={styles.fieldValue}>
              {resourceIds.length === 0
                ? "Ajouter des ressources"
                : `${resourceIds.length} ressource${resourceIds.length > 1 ? "s" : ""} sélectionnée${resourceIds.length > 1 ? "s" : ""}`}
            </Text>
            <ChevronDown size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      </BottomSheet>

      <ResourcePickerSheet
        visible={showResourcePicker}
        onClose={() => setShowResourcePicker(false)}
        onSelect={setResourceIds}
        selectedIds={resourceIds}
        subjectFilter={selectedSubjectId || undefined}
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
    chipRow: { gap: 8, paddingRight: 4 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
    },
    chipActive: {
      borderColor: colors.accent,
      backgroundColor: colors.accentLight,
    },
    chipText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
    },
    chipTextActive: { color: colors.accent },
    childChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
    },
    childAvatar: {
      width: 24,
      height: 24,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    childAvatarText: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: "#fff",
    },
    childChipText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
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
  });
