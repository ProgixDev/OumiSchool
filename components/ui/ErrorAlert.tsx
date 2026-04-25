import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withRepeat,
} from "react-native-reanimated";
import { AlertCircle } from "lucide-react-native";
import { useTheme } from "@/hooks/use-theme";
import { FONTS } from "@/config/fonts";
import { RADIUS } from "@/constants/tokens";

interface ErrorAlertProps {
  message: string;
  onDismiss?: () => void; // Kept for compatibility, though not shown in the reference
}

export const ErrorAlert: React.FC<ErrorAlertProps> = ({ message }) => {
  const { colors } = useTheme();
  const shakeOffset = useSharedValue(0);

  useEffect(() => {
    if (message) {
      shakeOffset.value = withSequence(
        withTiming(-8, { duration: 40 }),
        withRepeat(withTiming(8, { duration: 80 }), 3, true),
        withTiming(0, { duration: 40 }),
      );
    }
  }, [message]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeOffset.value }],
  }));

  if (!message) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: colors.error + "10" },
        shakeStyle,
      ]}
    >
      <View style={[styles.iconContainer, { backgroundColor: colors.error }]}>
        <Text style={styles.iconText}>!</Text>
      </View>
      <Text style={[styles.message, { color: colors.error }]}>{message}</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    marginBottom: 20,
    gap: 10,
    width: "100%",
  },
  iconContainer: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  iconText: {
    color: "white",
    fontSize: 12,
    fontWeight: "900",
  },
  message: {
    fontSize: 13,
    fontWeight: "600",
    fontFamily: FONTS.secondary,
  },
});
