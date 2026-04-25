import React, { useEffect } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import { Sun, Moon, Monitor } from "lucide-react-native";
import Animated, {
  FadeInRight,
  useAnimatedStyle,
  withSpring,
  withTiming,
  useSharedValue,
  interpolateColor,
} from "react-native-reanimated";

import { useTheme } from "@/hooks/use-theme";
import { ThemedText } from "@/components/themed-text";
import { RADIUS } from "@/constants/tokens";

const AnimatedTouchableOpacity =
  Animated.createAnimatedComponent(TouchableOpacity);

export function ThemeSelector() {
  const { colorScheme, setTheme, colors } = useTheme();

  const options = [
    { value: "light", icon: Sun, label: "Clair" },
    { value: "dark", icon: Moon, label: "Sombre" },
    { value: "system", icon: Monitor, label: "Système" },
  ] as const;

  return (
    <Animated.View
      entering={FadeInRight.delay(100).duration(500)}
      style={styles.container}
    >
      {options.map((option) => (
        <ThemeOption
          key={option.value}
          option={option}
          isActive={colorScheme === option.value}
          onPress={() => setTheme(option.value)}
          colors={colors}
        />
      ))}
    </Animated.View>
  );
}

function ThemeOption({ option, isActive, onPress, colors }: any) {
  const Icon = option.icon;
  const activeValue = useSharedValue(isActive ? 1 : 0);

  useEffect(() => {
    activeValue.value = withSpring(isActive ? 1 : 0, {
      damping: 15,
      stiffness: 120,
    });
  }, [isActive]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      backgroundColor: interpolateColor(
        activeValue.value,
        [0, 1],
        ["transparent", colors.surfaceSecondary],
      ),
      borderColor: interpolateColor(
        activeValue.value,
        [0, 1],
        ["transparent", colors.border],
      ),
      transform: [{ scale: withSpring(isActive ? 1 : 0.95) }],
    };
  });

  const iconStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: withSpring(isActive ? 1.1 : 1) }],
      opacity: isActive ? 1 : 0.6,
    };
  });

  return (
    <AnimatedTouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[styles.option, animatedStyle]}
    >
      <Animated.View style={iconStyle}>
        <Icon size={14} color={isActive ? colors.accent : colors.textMuted} />
      </Animated.View>
      {isActive && (
        <Animated.View entering={FadeInRight.duration(200)}>
          <ThemedText style={[styles.label, { color: colors.textPrimary }]}>
            {option.label}
          </ThemedText>
        </Animated.View>
      )}
    </AnimatedTouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    backgroundColor: "transparent",
    borderRadius: RADIUS.full,
    padding: 4,
    gap: 2,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    gap: 6,
    borderWidth: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
