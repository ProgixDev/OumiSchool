import React from "react";
import { TouchableOpacity, Text, Platform, StyleSheet } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "@/hooks/use-theme";
import { FONTS } from "@/config/fonts";

interface PlatformDatePickerProps {
  value: Date;
  mode: "date" | "time";
  onChange: (date: Date) => void;
  onClose: () => void;
  minimumDate?: Date;
  maximumDate?: Date;
  locale?: string;
}

export function PlatformDatePicker({
  value,
  mode,
  onChange,
  onClose,
  minimumDate,
  maximumDate,
  locale,
}: PlatformDatePickerProps) {
  const { colors } = useTheme();

  if (Platform.OS === "ios") {
    return (
      <>
        <DateTimePicker
          value={value}
          mode={mode}
          display="spinner"
          onChange={(_, d) => {
            if (d) onChange(d);
          }}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          locale={locale}
        />
        <TouchableOpacity onPress={onClose}>
          <Text style={[styles.ok, { color: colors.accent }]}>OK</Text>
        </TouchableOpacity>
      </>
    );
  }

  return (
    <DateTimePicker
      value={value}
      mode={mode}
      display="default"
      onChange={(_, d) => {
        onClose();
        if (d) onChange(d);
      }}
      minimumDate={minimumDate}
      maximumDate={maximumDate}
    />
  );
}

const styles = StyleSheet.create({
  ok: {
    textAlign: "right",
    fontFamily: FONTS.secondary,
    fontSize: 15,
    paddingVertical: 6,
  },
});
