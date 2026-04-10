import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Check, ChevronDown } from "lucide-react-native";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";

import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import { FONTS } from "@/config/fonts";

export interface InlineDropdownOption {
  id: string;
  label: string;
  color?: string;
}

interface InlineDropdownRenderContext {
  isOpen: boolean;
  disabled: boolean;
  readOnly: boolean;
  selectedIds: string[];
  selectedOptions: InlineDropdownOption[];
}

interface InlineDropdownOptionRenderContext {
  selected: boolean;
}

interface InlineDropdownProps {
  leftIcon: React.ReactNode;
  valueText: string;
  options: InlineDropdownOption[];
  selectedIds: string[];
  onChangeSelectedIds: (ids: string[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  noneOptionLabel?: string;
  emptyText?: string;
  maxListHeight?: number;
  renderTriggerContent?: (
    context: InlineDropdownRenderContext,
  ) => React.ReactNode;
  renderOptionContent?: (
    option: InlineDropdownOption,
    context: InlineDropdownOptionRenderContext,
  ) => React.ReactNode;
  renderNoneOptionContent?: (
    context: InlineDropdownOptionRenderContext,
  ) => React.ReactNode;
}

export default function InlineDropdown({
  leftIcon,
  valueText,
  options,
  selectedIds,
  onChangeSelectedIds,
  multiple = false,
  disabled = false,
  readOnly = false,
  noneOptionLabel,
  emptyText = "Aucune option",
  maxListHeight = 220,
  renderTriggerContent,
  renderOptionContent,
  renderNoneOptionContent,
}: InlineDropdownProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (disabled || readOnly) setIsOpen(false);
  }, [disabled, readOnly]);

  const isInteractive = !disabled && !readOnly;
  const selectedOptions = useMemo(
    () => options.filter((option) => selectedIds.includes(option.id)),
    [options, selectedIds],
  );

  const isSelected = (id: string) => selectedIds.includes(id);

  const handleSelect = (id: string) => {
    if (multiple) {
      onChangeSelectedIds(
        isSelected(id)
          ? selectedIds.filter((existingId) => existingId !== id)
          : [...selectedIds, id],
      );
      return;
    }
    onChangeSelectedIds(id ? [id] : []);
    setIsOpen(false);
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.trigger, disabled && styles.triggerDisabled]}
        onPress={() => isInteractive && setIsOpen((prev) => !prev)}
        disabled={!isInteractive}
      >
        {renderTriggerContent ? (
          <View style={styles.customTriggerContent}>
            {renderTriggerContent({
              isOpen,
              disabled,
              readOnly,
              selectedIds,
              selectedOptions,
            })}
          </View>
        ) : (
          <>
            {leftIcon}
            <Text
              style={[styles.valueText, disabled && styles.valueTextDisabled]}
            >
              {valueText}
            </Text>
          </>
        )}
        <ChevronDown
          size={16}
          color={colors.textMuted}
          style={isOpen ? { transform: [{ rotate: "180deg" }] } : undefined}
        />
      </TouchableOpacity>

      {isOpen && (
        <Animated.View
          entering={FadeInDown.duration(180)}
          exiting={FadeOutUp.duration(140)}
          style={styles.list}
        >
          {noneOptionLabel ? (
            <TouchableOpacity
              style={[styles.option, styles.optionNoBorder]}
              onPress={() => handleSelect("")}
              activeOpacity={0.7}
            >
              {renderNoneOptionContent ? (
                <View style={styles.customOptionContent}>
                  {renderNoneOptionContent({ selected: !selectedIds.length })}
                </View>
              ) : (
                <>
                  <View
                    style={[styles.dot, { backgroundColor: colors.textMuted }]}
                  />
                  <Text style={styles.optionText}>{noneOptionLabel}</Text>
                </>
              )}
              {!selectedIds.length && <Check size={16} color={colors.accent} />}
            </TouchableOpacity>
          ) : null}

          <ScrollView
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            style={{ maxHeight: maxListHeight }}
          >
            {options.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>{emptyText}</Text>
              </View>
            ) : (
              options.map((option, index) => {
                const selected = isSelected(option.id);
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[
                      styles.option,
                      !noneOptionLabel && index === 0 && styles.optionNoBorder,
                    ]}
                    onPress={() => handleSelect(option.id)}
                    activeOpacity={0.7}
                  >
                    {renderOptionContent ? (
                      <View style={styles.customOptionContent}>
                        {renderOptionContent(option, { selected })}
                      </View>
                    ) : (
                      <>
                        <View
                          style={[
                            styles.dot,
                            {
                              backgroundColor: option.color ?? colors.textMuted,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            styles.optionText,
                            selected &&
                              option.color && {
                                color: option.color,
                              },
                          ]}
                          numberOfLines={1}
                        >
                          {option.label}
                        </Text>
                      </>
                    )}
                    {selected && (
                      <Check size={16} color={option.color ?? colors.accent} />
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </Animated.View>
      )}
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    trigger: {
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
    triggerDisabled: {
      opacity: 0.55,
    },
    customTriggerContent: {
      flex: 1,
    },
    valueText: {
      flex: 1,
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
    },
    valueTextDisabled: {
      color: colors.textMuted,
    },
    list: {
      marginTop: 8,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
      overflow: "hidden",
    },
    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    optionNoBorder: {
      borderTopWidth: 0,
    },
    customOptionContent: {
      flex: 1,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    optionText: {
      flex: 1,
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
    },
    emptyWrap: {
      paddingHorizontal: 14,
      paddingVertical: 16,
    },
    emptyText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
    },
  });
