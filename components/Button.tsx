import React from "react";
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacityProps,
  ViewStyle,
  TextStyle,
  StyleProp,
} from "react-native";
import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: "primary" | "secondary" | "outline" | "ghost";
  isLoading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = "primary",
  isLoading = false,
  fullWidth = false,
  style,
  textStyle,
  icon,
  disabled,
  ...props
}) => {
  const { colors } = useTheme();

  const getBackgroundColor = () => {
    if (disabled || isLoading) return colors.surfaceSecondary + "50";
    switch (variant) {
      case "primary":
        return colors.accent;
      case "secondary":
        return colors.surfaceTertiary;
      case "outline":
        return "transparent";
      case "ghost":
        return "transparent";
      default:
        return colors.accent;
    }
  };

  const getTextColor = () => {
    if (disabled || isLoading) return colors.textMuted;
    switch (variant) {
      case "primary":
        return "#FFFFFF";
      case "secondary":
        return colors.textPrimary;
      case "outline":
        return colors.accent;
      case "ghost":
        return colors.textSecondary;
      default:
        return "#FFFFFF";
    }
  };

  const getBorderColor = () => {
    if (disabled || isLoading) return colors.border + "30";
    if (variant === "outline") return colors.accent;
    return "transparent";
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: getBorderColor(),
          borderWidth: 1.5,
          width: fullWidth ? "100%" : "auto",
        },
        !disabled &&
          !isLoading &&
          variant === "primary" && {
            shadowColor: colors.accent,
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
            elevation: 4,
          },
        style,
      ]}
      disabled={disabled || isLoading}
      activeOpacity={0.8}
      {...props}
    >
      {isLoading ? (
        <ActivityIndicator color={getTextColor()} />
      ) : (
        <>
          {icon && <>{icon}</>}
          <Text
            style={[
              styles.text,
              {
                color: getTextColor(),
                marginLeft: icon ? 8 : 0,
              },
              textStyle,
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    paddingHorizontal: 24,
  },
  text: {
    fontFamily: FONTS.secondary,
    fontWeight: "600",
    fontSize: 16,
  },
});
