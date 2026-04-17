import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Mail, Lock, ArrowRight } from "lucide-react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
} from "react-native-reanimated";

import { FONTS } from "@/config/fonts";
import { ASSETS } from "@/config/assets";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ErrorAlert } from "@/components/ui";
import { useAppDispatch } from "@/store/hooks";
import { saveAuthState } from "@/store/slices/authSlice";
import {
  useLogin,
  extractDisplayName,
  extractAvatarUrl,
} from "@/hooks/api/auth";
import { setToken, setRefreshToken } from "@/hooks/api/client";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

type ServerStatus = "checking" | "online" | "offline";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

export default function SignInScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const loginMutation = useLogin();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus>("checking");

  // Pulse animation for the online dot
  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: pulse.value,
  }));

  useEffect(() => {
    if (serverStatus === "online") {
      pulse.value = withRepeat(
        withSequence(
          withTiming(0.4, { duration: 800 }),
          withTiming(1, { duration: 800 }),
        ),
        -1,
        false,
      );
    } else {
      pulse.value = 1;
    }
  }, [serverStatus]);

  useEffect(() => {
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | undefined;
    let activeController: AbortController | undefined;

    const check = () => {
      const controller = new AbortController();
      activeController = controller;
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      fetch(`${API_URL}/health`, { signal: controller.signal })
        .then((res) => {
          if (!cancelled) setServerStatus(res.ok ? "online" : "offline");
        })
        .catch(() => {
          if (!cancelled) setServerStatus("offline");
        })
        .finally(() => clearTimeout(timeoutId));
    };

    check();
    intervalId = setInterval(check, 30000);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
      activeController?.abort();
    };
  }, []);

  const handleSignIn = async () => {
    if (!email || !password) return;
    setError(null);
    try {
      const data = await loginMutation.mutateAsync({ email, password });
      const rawRole = data.user.role.toUpperCase();
      let appRole: "parent" | "tutor" | "child";
      if (rawRole === "TUTOR") {
        appRole = "tutor";
      } else if (rawRole === "CHILD") {
        appRole = "child";
      } else if (rawRole === "PARENT") {
        appRole = "parent";
      } else {
        throw new Error(
          "Ce rôle n'est pas supporté dans l'application mobile.",
        );
      }
      // Write tokens to AsyncStorage before navigating.
      // mutateAsync resolves before onSuccess, so we write here explicitly.
      await setToken(data.tokens.accessToken);
      await setRefreshToken(data.tokens.refreshToken);
      await dispatch(
        saveAuthState({
          user: {
            id: data.user.id,
            email: data.user.email,
            name: extractDisplayName(data.user),
            role: appRole,
            avatar: extractAvatarUrl(data.user),
            ...(appRole === "child" && data.user.child
              ? { grade: data.user.child.grade }
              : {}),
          },
          token: data.tokens.accessToken,
        }) as any,
      );
      if (appRole === "tutor") {
        router.replace("/(tabs-tutor)");
      } else if (appRole === "child") {
        router.replace("/(tabs-child)");
      } else {
        router.replace("/(tabs)");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Identifiants incorrects");
    }
  };

  // Arrière-plan décoré avec points
  const BackgroundDecorations = () => (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View
        style={[
          styles.dot,
          {
            top: "15%",
            left: "10%",
            backgroundColor: "#6366F1",
            width: 16,
            height: 16,
          },
        ]}
      />
      <View
        style={[
          styles.dot,
          {
            top: "25%",
            right: "15%",
            backgroundColor: "#F59E0B",
            width: 20,
            height: 20,
          },
        ]}
      />
      <View
        style={[
          styles.dot,
          {
            bottom: "30%",
            left: "20%",
            backgroundColor: "#10B981",
            width: 12,
            height: 12,
            opacity: 0.6,
          },
        ]}
      />
      <View
        style={[
          styles.dot,
          {
            bottom: "20%",
            right: "25%",
            backgroundColor: "#EF4444",
            width: 14,
            height: 14,
          },
        ]}
      />
      <View style={[styles.ring, { top: "10%", right: "-10%" }]} />
      <View style={[styles.ring, { bottom: "5%", left: "-15%" }]} />
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <BackgroundDecorations />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Logo et Header */}
        <Animated.View
          entering={FadeInUp.delay(200).duration(600)}
          style={styles.header}
        >
          <View style={styles.logoContainer}>
            <Image
              source={ASSETS.logo}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.title}>Bienvenue !</Text>
          <Text style={styles.subtitle}>
            Connectez-vous à votre espace Oumi&apos;School
          </Text>
        </Animated.View>

        {/* Formulaire */}
        <Animated.View
          entering={FadeInDown.delay(400).duration(600)}
          style={styles.formCard}
        >
          <Input
            label="Email"
            placeholder="votre@email.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            icon={<Mail size={18} color={colors.textMuted} />}
            containerStyle={styles.inputContainer}
          />

          <Input
            label="Mot de passe"
            placeholder="••••••••"
            value={password}
            onChangeText={setPassword}
            isPassword
            icon={<Lock size={18} color={colors.textMuted} />}
            containerStyle={styles.inputContainer}
          />

          <TouchableOpacity
            style={styles.forgotPassword}
            onPress={() => router.push("/forgot-password")}
          >
            <Text style={styles.forgotPasswordText}>Mot de passe oublié ?</Text>
          </TouchableOpacity>

          {error && (
            <ErrorAlert message={error} onDismiss={() => setError(null)} />
          )}

          <Button
            title="Se connecter"
            onPress={handleSignIn}
            isLoading={loginMutation.isPending}
            fullWidth
            style={styles.signInButton}
            icon={<ArrowRight size={18} color="white" />}
          />
        </Animated.View>

        {/* Footer */}
        <Animated.View
          entering={FadeInDown.delay(600).duration(600)}
          style={styles.footer}
        >
          <Text style={styles.footerText}>Pas encore membre ? </Text>
          <TouchableOpacity onPress={() => router.push("/sign-up")}>
            <Text style={styles.signUpText}>Créer un compte</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Server Status */}
        <Animated.View
          entering={FadeInDown.delay(800).duration(500)}
          style={[
            styles.statusPill,
            serverStatus === "online" && styles.statusPillOnline,
            serverStatus === "offline" && styles.statusPillOffline,
            serverStatus === "checking" && styles.statusPillChecking,
          ]}
        >
          <View style={styles.statusDotWrapper}>
            {serverStatus === "online" && (
              <Animated.View style={[styles.statusDotPulse, pulseStyle]} />
            )}
            <View
              style={[
                styles.statusDot,
                serverStatus === "online" && styles.statusDotOnline,
                serverStatus === "offline" && styles.statusDotOffline,
                serverStatus === "checking" && styles.statusDotChecking,
              ]}
            />
          </View>
          <Text
            style={[
              styles.statusText,
              serverStatus === "online" && styles.statusTextOnline,
              serverStatus === "offline" && styles.statusTextOffline,
              serverStatus === "checking" && styles.statusTextChecking,
            ]}
          >
            {serverStatus === "online" && "Serveur en ligne"}
            {serverStatus === "offline" && "Serveur hors ligne"}
            {serverStatus === "checking" && "Connexion…"}
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
    },
    // Décorations
    dot: {
      position: "absolute",
      borderRadius: 999,
      opacity: 0.5,
    },
    ring: {
      position: "absolute",
      width: 200,
      height: 200,
      borderRadius: 100,
      borderWidth: 1,
      borderColor: colors.border,
      opacity: 0.3,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 24,
      paddingTop: 40,
      paddingBottom: 40,
    },

    // Header avec logo
    header: {
      alignItems: "center",
      marginBottom: 32,
    },
    logoContainer: {
      width: 90,
      height: 90,
      backgroundColor: colors.surface,
      borderRadius: 28,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 20,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 10,
      elevation: 3,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    logo: {
      width: 60,
      height: 60,
    },
    title: {
      fontFamily: FONTS.fredoka,
      fontSize: 28,
      color: colors.textPrimary,
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 15,
      color: colors.textSecondary,
      textAlign: "center",
    },

    // Formulaire
    formCard: {
      backgroundColor: colors.surface,
      borderRadius: 28,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      marginBottom: 24,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.04,
      shadowRadius: 16,
      elevation: 4,
    },
    inputContainer: {
      marginBottom: 16,
    },
    forgotPassword: {
      alignSelf: "flex-end",
      marginBottom: 20,
    },
    forgotPasswordText: {
      fontSize: 13,
      color: colors.accent,
      fontWeight: "600",
    },
    signInButton: {
      height: 52,
      borderRadius: 30,
      backgroundColor: colors.accent,
      marginBottom: 16,
    },

    // Footer
    footer: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
    },
    footerText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    signUpText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.accent,
    },

    // Server status pill
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "center",
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 20,
      borderWidth: 1,
      marginBottom: 8,
      gap: 7,
    },
    statusPillOnline: {
      backgroundColor: "#F0FDF4",
      borderColor: "#BBF7D0",
    },
    statusPillOffline: {
      backgroundColor: "#FEF2F2",
      borderColor: "#FECACA",
    },
    statusPillChecking: {
      backgroundColor: colors.surfaceTertiary,
      borderColor: colors.border,
    },
    statusDotWrapper: {
      width: 10,
      height: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      position: "absolute",
    },
    statusDotOnline: {
      backgroundColor: "#22C55E",
    },
    statusDotOffline: {
      backgroundColor: "#EF4444",
    },
    statusDotChecking: {
      backgroundColor: colors.textMuted,
    },
    statusDotPulse: {
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: "#22C55E",
      position: "absolute",
      opacity: 0.3,
    },
    statusText: {
      fontSize: 12,
      fontWeight: "600",
    },
    statusTextOnline: {
      color: "#16A34A",
    },
    statusTextOffline: {
      color: "#DC2626",
    },
    statusTextChecking: {
      color: colors.textMuted,
    },

    // Dev button
    devButton: {
      marginTop: 8,
      paddingVertical: 14,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderStyle: "dashed",
      borderRadius: 30,
      backgroundColor: colors.surface,
    },
    devButtonText: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: "600",
    },
  });
