import React, { useState } from "react";
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  TextInputProps,
  Pressable,
  ViewStyle,
  StyleProp,
} from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolateColor,
  FadeInDown,
  FadeOutUp,
} from "react-native-reanimated";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  isPassword?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  icon,
  isPassword = false,
  style,
  containerStyle,
  onFocus,
  onBlur,
  ...props
}) => {
  const [isSecure, setIsSecure] = useState(isPassword);
  const { colors, isDark } = useTheme();

  // Animation value: 0 = blurred, 1 = focused
  const focusProgress = useSharedValue(0);

  const handleFocus = (e: any) => {
    focusProgress.value = withTiming(1, { duration: 200 });
    onFocus?.(e);
  };

  const handleBlur = (e: any) => {
    focusProgress.value = withTiming(0, { duration: 200 });
    onBlur?.(e);
  };

  const animatedContainerStyle = useAnimatedStyle(() => {
    const borderColor = interpolateColor(
      focusProgress.value,
      [0, 1],
      ["transparent", colors.accent],
    );

    const backgroundColor = interpolateColor(
      focusProgress.value,
      [0, 1],
      [colors.surfaceSecondary, colors.surfaceTertiary],
    );

    return {
      borderColor: error ? colors.error : borderColor,
      backgroundColor: backgroundColor,
      borderWidth: 1.5,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.05,
      shadowRadius: 8,
      elevation: 3,
    };
  });

  return (
    <View style={containerStyle as any}>
      {label && (
        <Text style={[styles.label, { color: colors.textSecondary }]}>
          {label}
        </Text>
      )}

      <Animated.View
        style={[styles.inputContainer, animatedContainerStyle, style] as any}
      >
        {icon && <View style={styles.iconContainer}>{icon}</View>}

        <TextInput
          style={[styles.input, { color: colors.textPrimary }]}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isSecure}
          onFocus={handleFocus}
          onBlur={handleBlur}
          accessibilityLabel={props.accessibilityLabel || label}
          accessibilityHint={
            props.accessibilityHint ||
            (isPassword
              ? "Double tap pour basculer la visibilité du mot de passe"
              : undefined)
          }
          {...props}
        />

        {isPassword && (
          <Pressable
            onPress={(e) => {
              // Prevent losing focus on the input
              e.preventDefault();
              setIsSecure(!isSecure);
            }}
            style={styles.eyeIcon}
            hitSlop={10}
          >
            {isSecure ? (
              <Eye size={20} color={colors.textMuted} />
            ) : (
              <EyeOff size={20} color={colors.textMuted} />
            )}
          </Pressable>
        )}
      </Animated.View>

      {error && (
        <Animated.View
          entering={FadeInDown.duration(200)}
          exiting={FadeOutUp.duration(150)}
        >
          <Text style={[styles.errorText, { color: colors.error }]}>
            {error}
          </Text>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  label: {
    fontFamily: FONTS.secondary,
    fontWeight: "600",
    fontSize: 14,
    marginBottom: 8,
    marginLeft: 4,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    height: 56,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  iconContainer: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.secondary,
    fontSize: 16,
    height: "100%",
  },
  eyeIcon: {
    padding: 4,
  },
  errorText: {
    fontFamily: FONTS.secondary,
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
});
