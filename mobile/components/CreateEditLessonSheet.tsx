import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import {
  Plus,
  Trash2,
  AlertTriangle,
  BookOpen,
  GraduationCap,
  Lock,
  CheckCircle2,
} from "lucide-react-native";

import { BottomSheet } from "@/components/ui/BottomSheet";
import InlineDropdown from "@/components/ui/InlineDropdown";
import { FeedbackModal } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { FONTS } from "@/config/fonts";
import { useSubjects } from "@/hooks/api/subjects";
import { useResources } from "@/hooks/api/resources";
import {
  useCreateLesson,
  useUpdateLesson,
  useLessonUsage,
} from "@/hooks/api/lessons";
import { Lesson } from "@/hooks/api/lessons/api";

interface CreateEditLessonSheetProps {
  visible: boolean;
  onClose: () => void;
  lesson?: Lesson;
}

interface MaterialDraft {
  title: string;
  resourceId?: string;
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

export default function CreateEditLessonSheet({
  visible,
  onClose,
  lesson,
}: CreateEditLessonSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isEdit = !!lesson;

  const { data: subjects = [] } = useSubjects();
  const { data: resources = [] } = useResources({ status: "PUBLISHED" });

  const createMutation = useCreateLesson();
  const updateMutation = useUpdateLesson();
  const { data: usage } = useLessonUsage(isEdit ? lesson!.id : undefined);

  const [title, setTitle] = useState<string>("");
  const [subjectId, setSubjectId] = useState<string>("");
  const [grade, setGrade] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [materials, setMaterials] = useState<MaterialDraft[]>([]);
  const [feedbackModal, setFeedbackModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({ visible: false, title: "", message: "" });

  // Hydrate when lesson prop changes
  useEffect(() => {
    if (visible) {
      setTitle(lesson?.title ?? "");
      setSubjectId(lesson?.subjectId ?? "");
      setGrade(lesson?.grade ?? "");
      setDescription(lesson?.description ?? "");
      setMaterials(
        lesson?.materials.map((m) => ({
          title: m.title,
          resourceId: m.resourceId ?? undefined,
        })) ?? [],
      );
    }
  }, [visible, lesson]);

  const subjectOptions = useMemo(
    () =>
      subjects.map((s) => ({
        id: s.id,
        label: s.name,
        color: s.color,
      })),
    [subjects],
  );

  const resourceOptions = useMemo(
    () => resources.map((r) => ({ id: r.id, label: r.title })),
    [resources],
  );

  const selectedSubject = subjects.find((s) => s.id === subjectId);

  const isValid = title.trim().length > 0 && !!subjectId;
  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const usageCount = usage?.calendarEventCount ?? 0;

  const addMaterial = () => {
    setMaterials((prev) => [...prev, { title: "" }]);
  };

  const updateMaterial = (index: number, patch: Partial<MaterialDraft>) => {
    setMaterials((prev) =>
      prev.map((m, i) => (i === index ? { ...m, ...patch } : m)),
    );
  };

  const removeMaterial = (index: number) => {
    setMaterials((prev) => prev.filter((_, i) => i !== index));
  };

  const reset = () => {
    setTitle("");
    setSubjectId("");
    setGrade("");
    setDescription("");
    setMaterials([]);
  };

  const doSubmit = async () => {
    const cleanedMaterials = materials
      .filter((m) => m.title.trim().length > 0)
      .map((m) => ({
        title: m.title.trim(),
        ...(m.resourceId ? { resourceId: m.resourceId } : {}),
      }));

    try {
      if (isEdit) {
        await updateMutation.mutateAsync({
          id: lesson!.id,
          data: {
            title: title.trim(),
            subjectId,
            grade: grade || undefined,
            description: description.trim() || undefined,
            materials: cleanedMaterials,
          },
        });
      } else {
        await createMutation.mutateAsync({
          title: title.trim(),
          subjectId,
          grade: grade || undefined,
          description: description.trim() || undefined,
          materials: cleanedMaterials,
        });
      }
      reset();
      onClose();
    } catch (err: unknown) {
      setFeedbackModal({
        visible: true,
        title: "Erreur",
        message:
          err instanceof Error
            ? err.message
            : "Impossible d'enregistrer la leçon",
      });
    }
  };

  const handleSubmit = () => {
    if (!isValid) return;

    // Warn if editing a lesson used by calendar events
    if (isEdit && usageCount > 0) {
      Alert.alert(
        "Modifier cette leçon ?",
        `Cette leçon est utilisée dans ${usageCount} session${
          usageCount > 1 ? "s" : ""
        } planifiée${
          usageCount > 1 ? "s" : ""
        }. Les modifications s'appliqueront à toutes.`,
        [
          { text: "Annuler", style: "cancel" },
          { text: "Confirmer", onPress: doSubmit },
        ],
      );
      return;
    }

    doSubmit();
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={handleClose}
        title={isEdit ? "Modifier la leçon" : "Nouvelle leçon"}
        subtitle={
          isEdit
            ? "Mettre à jour le contenu de la leçon"
            : "Créer une leçon réutilisable"
        }
        maxHeight="92%"
        footer={
          <TouchableOpacity
            style={[
              styles.submitBtn,
              (!isValid || isSubmitting) && styles.submitBtnDisabled,
            ]}
            onPress={handleSubmit}
            disabled={!isValid || isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.submitBtnText}>
                {isEdit ? "Enregistrer" : "Créer la leçon"}
              </Text>
            )}
          </TouchableOpacity>
        }
      >
        {isEdit && usageCount > 0 ? (
          <View style={styles.warningBanner}>
            <AlertTriangle size={16} color={colors.warning ?? "#F59E0B"} />
            <Text style={styles.warningText}>
              Utilisée dans {usageCount} session
              {usageCount > 1 ? "s" : ""}. Les modifications s&apos;appliqueront
              à toutes.
            </Text>
          </View>
        ) : null}

        {/* Title */}
        <Text style={styles.label}>Titre *</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Ex. Fractions — niveau 1"
          placeholderTextColor={colors.textMuted}
        />

        {/* Subject */}
        <Text style={styles.label}>Matière *</Text>
        <InlineDropdown
          leftIcon={
            <BookOpen
              size={16}
              color={selectedSubject?.color ?? colors.textMuted}
            />
          }
          valueText={selectedSubject?.name ?? "Sélectionner une matière"}
          options={subjectOptions}
          selectedIds={subjectId ? [subjectId] : []}
          onChangeSelectedIds={(ids) => setSubjectId(ids[0] ?? "")}
        />

        {/* Grade */}
        <Text style={styles.label}>Niveau</Text>
        <InlineDropdown
          leftIcon={<GraduationCap size={16} color={colors.textMuted} />}
          valueText={grade || "Tous niveaux"}
          options={GRADES.map((g) => ({ id: g, label: g }))}
          selectedIds={grade ? [grade] : []}
          onChangeSelectedIds={(ids) => setGrade(ids[0] ?? "")}
          noneOptionLabel="Tous niveaux"
        />

        {/* Description */}
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textarea]}
          value={description}
          onChangeText={setDescription}
          placeholder="Objectifs, instructions, notes..."
          placeholderTextColor={colors.textMuted}
          multiline
        />

        {/* Materials */}
        <View style={styles.materialsHeader}>
          <Text style={styles.label}>Contenu / ressources</Text>
          <TouchableOpacity onPress={addMaterial} style={styles.addMaterialBtn}>
            <Plus size={14} color={colors.accent} />
            <Text style={styles.addMaterialText}>Ajouter</Text>
          </TouchableOpacity>
        </View>

        {materials.some((m) => {
          const r = resources.find((x) => x.id === m.resourceId);
          return r && !r.hasEntitlement;
        }) ? (
          <View style={styles.lockedBannerRow}>
            <Lock size={13} color={colors.textMuted} />
            <Text style={styles.lockedBannerText}>
              Votre enfant ne verra pas les ressources verrouillées tant
              qu&apos;elles ne sont pas achetées ou ajoutées à la bibliothèque.
            </Text>
          </View>
        ) : null}

        {materials.length === 0 ? (
          <Text style={styles.emptyMaterials}>
            Aucun contenu. Ajoutez des titres ou liez des ressources.
          </Text>
        ) : (
          materials.map((m, idx) => {
            const selectedResource = resources.find(
              (r) => r.id === m.resourceId,
            );
            const isLocked =
              !!selectedResource && !selectedResource.hasEntitlement;
            return (
              <View key={idx} style={styles.materialRow}>
                <View style={{ flex: 1, gap: 6 }}>
                  <TextInput
                    style={styles.input}
                    value={m.title}
                    onChangeText={(t) => updateMaterial(idx, { title: t })}
                    placeholder="Titre du contenu"
                    placeholderTextColor={colors.textMuted}
                  />
                  <InlineDropdown
                    leftIcon={<BookOpen size={14} color={colors.textMuted} />}
                    valueText={
                      selectedResource?.title ??
                      "Lier une ressource (optionnel)"
                    }
                    options={resourceOptions}
                    selectedIds={m.resourceId ? [m.resourceId] : []}
                    onChangeSelectedIds={(ids) =>
                      updateMaterial(idx, {
                        resourceId: ids[0] || undefined,
                      })
                    }
                    noneOptionLabel="Aucune"
                    renderOptionContent={(option) => {
                      const optResource = resources.find(
                        (r) => r.id === option.id,
                      );
                      const optLocked =
                        !!optResource && !optResource.hasEntitlement;
                      return (
                        <View style={styles.optionRow}>
                          <Text
                            style={[
                              styles.optionLabel,
                              optLocked && styles.optionLabelLocked,
                            ]}
                            numberOfLines={1}
                          >
                            {option.label}
                          </Text>
                          {optLocked ? (
                            <View style={styles.optionLockBadge}>
                              <Lock size={10} color={colors.textMuted} />
                              <Text style={styles.optionLockBadgeText}>
                                {optResource?.isPaid
                                  ? "Achat requis"
                                  : "Ajout requis"}
                              </Text>
                            </View>
                          ) : optResource ? (
                            <CheckCircle2 size={12} color={"#10B981"} />
                          ) : null}
                        </View>
                      );
                    }}
                  />
                  {selectedResource ? (
                    <View
                      style={[
                        styles.entitlementHint,
                        isLocked
                          ? styles.entitlementHintLocked
                          : styles.entitlementHintOwned,
                      ]}
                    >
                      {isLocked ? (
                        <>
                          <Lock size={11} color={colors.textMuted} />
                          <Text style={styles.entitlementHintText}>
                            Accès{" "}
                            {selectedResource.isPaid
                              ? "payant (achat requis)"
                              : "verrouillé (ajout à la bibliothèque requis)"}
                          </Text>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={11} color="#10B981" />
                          <Text
                            style={[
                              styles.entitlementHintText,
                              { color: "#10B981" },
                            ]}
                          >
                            Accessible
                          </Text>
                        </>
                      )}
                    </View>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={() => removeMaterial(idx)}
                  style={styles.removeMaterialBtn}
                >
                  <Trash2 size={16} color={colors.error} />
                </TouchableOpacity>
              </View>
            );
          })
        )}

        <View style={{ height: 24 }} />
      </BottomSheet>

      <FeedbackModal
        visible={feedbackModal.visible}
        type="error"
        title={feedbackModal.title}
        message={feedbackModal.message}
        onDismiss={() =>
          setFeedbackModal({ visible: false, title: "", message: "" })
        }
      />
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    label: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textPrimary,
      marginTop: 14,
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
      backgroundColor: colors.surfaceSecondary,
    },
    textarea: {
      minHeight: 80,
      textAlignVertical: "top",
    },
    warningBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: (colors.warning ?? "#F59E0B") + "15",
      borderWidth: 1,
      borderColor: (colors.warning ?? "#F59E0B") + "55",
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 8,
    },
    warningText: {
      flex: 1,
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
    },
    materialsHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    addMaterialBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: colors.accentLight,
      marginTop: 8,
    },
    addMaterialText: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.accent,
      fontWeight: "600",
    },
    materialRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      marginBottom: 10,
    },
    optionRow: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    optionLabel: {
      flex: 1,
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
    },
    optionLabelLocked: {
      color: colors.textMuted,
    },
    optionLockBadge: {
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
    optionLockBadgeText: {
      fontSize: 10,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
      fontWeight: "600",
    },
    entitlementHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      alignSelf: "flex-start",
    },
    entitlementHintLocked: {
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    entitlementHintOwned: {
      backgroundColor: "#10B98114",
      borderWidth: 1,
      borderColor: "#10B98140",
    },
    entitlementHintText: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
    },
    removeMaterialBtn: {
      padding: 10,
      marginTop: 0,
    },
    emptyMaterials: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
      paddingVertical: 8,
      fontStyle: "italic",
    },
    lockedBannerRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      padding: 10,
      marginBottom: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    lockedBannerText: {
      flex: 1,
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      lineHeight: 16,
    },
    submitBtn: {
      flex: 1,
      backgroundColor: colors.accent,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: "center",
    },
    submitBtnDisabled: {
      opacity: 0.4,
    },
    submitBtnText: {
      color: "#fff",
      fontSize: 15,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
    },
  });
