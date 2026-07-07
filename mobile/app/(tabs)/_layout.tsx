import { Tabs, useRouter } from "expo-router";
import React, { useEffect, useMemo } from "react";
import { Home, Users, User, GraduationCap, Library } from "lucide-react-native";
import { View, StyleSheet, Pressable, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FONTS } from "@/config/fonts";
import { useAppSelector } from "@/store/hooks";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

function CustomTabBar({ state, descriptors, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View
      style={[styles.tabBarContainer, { paddingBottom: insets.bottom + 12 }]}
    >
      <View style={styles.tabBar}>
        {state.routes.map((route: any, index: number) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={({ pressed }) => [
                styles.tabItemWrapper,
                pressed && styles.tabPressed,
              ]}
            >
              <View
                style={[
                  styles.tabIconContainer,
                  isFocused && styles.tabIconContainerActive,
                ]}
              >
                {options.tabBarIcon &&
                  options.tabBarIcon({
                    color: isFocused ? colors.accent : colors.textMuted,
                    focused: isFocused,
                  })}
              </View>
              <Text
                numberOfLines={1}
                allowFontScaling={false}
                style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
              >
                {options.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  const router = useRouter();
  const user = useAppSelector((state) => state.auth.user);
  const hydrated = useAppSelector((state) => state.auth.hydrated);

  useEffect(() => {
    if (!hydrated) return;
    if (!user) {
      router.replace("/sign-in");
    } else if (user.role === "tutor") {
      router.replace("/(tabs-tutor)");
    } else if (user.role === "child") {
      router.replace("/(tabs-child)");
    }
  }, [user, router, hydrated]);

  if (!hydrated || !user || user.role !== "parent") return null;

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Accueil",
          tabBarIcon: ({ color, focused }) => <Home size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="children-tab"
        options={{
          title: "Enfants",
          tabBarIcon: ({ color, focused }) => <Users size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: "Biblio",
          tabBarIcon: ({ color, focused }) => (
            <Library size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="tutors-tab"
        options={{
          title: "Tuteurs",
          tabBarIcon: ({ color, focused }) => (
            <GraduationCap size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarIcon: ({ color, focused }) => <User size={22} color={color} />,
        }}
      />
    </Tabs>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    tabBarContainer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: "center",
      backgroundColor: "transparent",
    },
    tabBar: {
      flexDirection: "row",
      backgroundColor: colors.surface,
      borderRadius: 40,
      paddingHorizontal: 8,
      paddingVertical: 8,
      width: "94%",
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
      elevation: 5,
    },
    tabItemWrapper: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    tabPressed: {
      opacity: 0.7,
      transform: [{ scale: 0.96 }],
    },
    tabIconContainer: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 2,
      overflow: "hidden",
    },
    tabIconContainerActive: {
      backgroundColor: colors.accentLight,
    },
    tabLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 9.5,
      fontWeight: "600",
      color: colors.textMuted,
      letterSpacing: -0.2,
      maxWidth: 70,
    },
    tabLabelActive: {
      color: colors.accent,
      fontWeight: "700",
    },
  });
