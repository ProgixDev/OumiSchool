import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  interpolate,
  interpolateColor,
} from "react-native-reanimated";

import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ErrorAlert } from "@/components/ui";
import { BlobBackground } from "@/components/ui/BlobBackground";
import { ThemeSelector } from "@/components/ThemeSelector";
import { BrandingLogo } from "@/components/BrandingLogo";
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
import { Colors } from "@/constants/theme";
import { RADIUS, SPACING } from "@/constants/tokens";
import { signInSchema } from "@/utils/validation";
import { useThemeTransition } from "@/components/providers/ThemeTransitionProvider";
import { FONTS } from "@/config/fonts";

type ServerStatus = "checking" | "online" | "offline";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

export default function SignInScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const loginMutation = useLogin();
  const { colors } = useTheme();
  const { progress } = useThemeTransition();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const animatedContainerStyle = useAnimatedStyle(() => {
    return {
      backgroundColor: interpolateColor(
        progress.value,
        [0, 1],
        [Colors.light.surface, Colors.dark.surface],
      ),
    };
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus>("checking");

  // Validation
  const validation = useMemo(() => {
    const result = signInSchema.safeParse({ email, password });
    return {
      success: result.success,
      errors: !result.success ? result.error.flatten().fieldErrors : {},
    };
  }, [email, password]);

  // Pulse animation for the online dot
  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: interpolate(pulse.value, [0.4, 1], [0.3, 0.6]),
  }));

  useEffect(() => {
    if (serverStatus === "online") {
      pulse.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 1000 }),
          withTiming(1, { duration: 1000 }),
        ),
        -1,
        false,
      );
    } else {
      pulse.value = 1;
    }
  }, [serverStatus, pulse]);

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

  const DEV_ACCOUNTS = [
    { label: "Tutor", email: "tutor@email.com", password: "password123", color: "#6366f1" },
    { label: "Parent", email: "parent@email.com", password: "password123", color: "#f97316" },
    { label: "Child", email: "student@email.com", password: "password123", color: "#22c55e" },
  ] as const;

  const handleDevLogin = async (devEmail: string, devPassword: string) => {
    setError(null);
    const data = await loginMutation.mutateAsync({ email: devEmail, password: devPassword });
    const rawRole = data.user.role.toUpperCase();
    let appRole: "parent" | "tutor" | "child";
    if (rawRole === "TUTOR") appRole = "tutor";
    else if (rawRole === "CHILD") appRole = "child";
    else appRole = "parent";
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
          ...(appRole === "child" && data.user.child ? { grade: data.user.child.grade } : {}),
        },
        token: data.tokens.accessToken,
      }) as any,
    );
    if (appRole === "tutor") router.replace("/(tabs-tutor)");
    else if (appRole === "child") router.replace("/(tabs-child)");
    else router.replace("/(tabs)");
  };

  const handleSignIn = async () => {
    if (!validation.success) return;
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

  return (
    <Animated.View style={[styles.container, animatedContainerStyle]}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <BlobBackground />

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
        >
          <View style={styles.topBar}>
            <ThemeSelector />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.mainContent}>
              {/* Logo */}
              <View style={styles.logoHeader} accessibilityRole="header">
                <Animated.View>
                  <BrandingLogo size={100} />
                </Animated.View>
                <Animated.View
                  entering={FadeInUp.delay(100).springify()}
                  style={styles.headerTextContainer}
                >
                  <Text
                    style={[styles.headerTitle, { color: colors.textPrimary }]}
                  >
                    Ravi de vous revoir !
                  </Text>
                  <Text
                    style={[
                      styles.headerSubtitle,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Connectez-vous pour continuer votre apprentissage
                  </Text>
                </Animated.View>
              </View>
              {/* Form */}
              <Animated.View
                entering={FadeInDown.delay(200).springify()}
                style={styles.formContainer}
              >
                <Input
                  placeholder="Email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  containerStyle={styles.inputContainer}
                  style={styles.input}
                  error={
                    email.length > 0 ? validation.errors.email?.[0] : undefined
                  }
                />

                <Input
                  placeholder="Mot de passe"
                  value={password}
                  onChangeText={setPassword}
                  isPassword
                  containerStyle={styles.inputContainer}
                  style={styles.input}
                  error={
                    password.length > 0
                      ? validation.errors.password?.[0]
                      : undefined
                  }
                />

                <TouchableOpacity
                  style={styles.forgotPassword}
                  onPress={() => router.push("/forgot-password")}
                  activeOpacity={0.6}
                  accessibilityRole="link"
                  accessibilityLabel="Mot de passe oublié ?"
                  accessibilityHint="Navigue vers l'écran de récupération de mot de passe"
                >
                  <Text style={styles.forgotPasswordText}>
                    Mot de passe oublié ?
                  </Text>
                </TouchableOpacity>

                {error && (
                  <View style={styles.errorWrapper}>
                    <ErrorAlert
                      message={error}
                      onDismiss={() => setError(null)}
                    />
                  </View>
                )}

                <Button
                  title="Se connecter"
                  onPress={handleSignIn}
                  isLoading={loginMutation.isPending}
                  disabled={!validation.success}
                  fullWidth
                  style={styles.signInButton}
                  textStyle={styles.signInButtonText}
                  accessibilityRole="button"
                  accessibilityState={{
                    disabled: !validation.success,
                    busy: loginMutation.isPending,
                  }}
                />

                {__DEV__ && (
                  <View style={styles.devPanel}>
                    <Text style={styles.devPanelLabel}>DEV QUICK LOGIN</Text>
                    <View style={styles.devAccountRow}>
                      {DEV_ACCOUNTS.map((acc) => (
                        <TouchableOpacity
                          key={acc.email}
                          style={[styles.devAccountBtn, { backgroundColor: acc.color }]}
                          disabled={loginMutation.isPending}
                          onPress={() => handleDevLogin(acc.email, acc.password)}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.devAccountBtnText}>{acc.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <TouchableOpacity
                      style={styles.devButton}
                      onPress={() => router.push("/onboarding")}
                    >
                      <Text style={styles.devButtonText}>Debug: Onboarding</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </Animated.View>
              {/* Footer */}
              <Animated.View
                entering={FadeInDown.delay(500).duration(800)}
                style={styles.footer}
              >
                <Text style={styles.footerText}>Pas encore membre ? </Text>
                <TouchableOpacity
                  onPress={() => router.push("/sign-up")}
                  activeOpacity={0.6}
                  accessibilityRole="link"
                  accessibilityLabel="Créer un compte"
                >
                  <Text style={styles.signUpText}>Créer un compte</Text>
                </TouchableOpacity>
              </Animated.View>
            </View>

            {/* Server Status */}
            <Animated.View
              entering={FadeInDown.delay(800).duration(500)}
              style={[
                styles.statusPill,
                serverStatus === "online" && styles.statusPillOnline,
                serverStatus === "offline" && styles.statusPillOffline,
                serverStatus === "checking" && styles.statusPillChecking,
              ]}
              accessibilityLabel={`Statut du serveur: ${
                serverStatus === "online"
                  ? "en ligne"
                  : serverStatus === "offline"
                    ? "hors ligne"
                    : "connexion en cours"
              }`}
              accessibilityLiveRegion="polite"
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
                  {
                    color:
                      serverStatus === "online"
                        ? colors.success
                        : serverStatus === "offline"
                          ? colors.error
                          : colors.textMuted,
                  },
                ]}
              >
                {serverStatus === "online" && "Serveur en ligne"}
                {serverStatus === "offline" && "Serveur hors ligne"}
                {serverStatus === "checking" && "Connexion…"}
              </Text>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Animated.View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    topBar: {
      paddingHorizontal: 24,
      paddingTop: 12,
      alignItems: "flex-end",
      zIndex: 10,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: SPACING.lg,
      paddingTop: 40,
      paddingBottom: 40,
    },
    mainContent: {
      flex: 1,
      justifyContent: "center",
      paddingBottom: 40,
    },
    logoHeader: {
      alignItems: "center",
      marginBottom: SPACING.xl,
    },
    headerTextContainer: {
      alignItems: "center",
      marginTop: SPACING.lg,
      paddingHorizontal: SPACING.md,
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 22,
      fontWeight: "700",
      marginBottom: 8,
      textAlign: "center",
    },
    headerSubtitle: {
      fontSize: 14,
      textAlign: "center",
      lineHeight: 20,
    },
    logo: {
      width: 120,
      height: 120,
    },
    formContainer: {
      width: "100%",
    },
    inputContainer: {
      marginBottom: SPACING.md,
    },
    input: {
      backgroundColor: colors.surfaceSecondary + "80",
      borderColor: colors.border + "40",
      height: 52,
      borderRadius: RADIUS.md,
    },
    forgotPassword: {
      alignSelf: "flex-end",
      marginTop: 4,
      marginBottom: SPACING.lg,
    },
    forgotPasswordText: {
      fontSize: 13,
      color: colors.accent,
      fontWeight: "700",
    },
    errorWrapper: {
      marginBottom: SPACING.md,
    },
    signInButton: {
      height: 52,
      borderRadius: RADIUS.md,
      backgroundColor: colors.accent,
      shadowColor: colors.accent,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 4,
    },
    signInButtonText: {
      fontSize: 15,
      fontWeight: "800",
      color: "#FFFFFF",
    },
    footer: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginTop: 40,
    },
    footerText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    signUpText: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.accent,
    },
    devPanel: {
      marginTop: 20,
      borderWidth: 1,
      borderColor: "#ca8a04",
      borderStyle: "dashed",
      borderRadius: RADIUS.md,
      padding: 12,
      gap: 10,
    },
    devPanelLabel: {
      color: "#ca8a04",
      fontSize: 10,
      fontWeight: "700",
      letterSpacing: 1.5,
      textAlign: "center",
    },
    devAccountRow: {
      flexDirection: "row",
      gap: 8,
      justifyContent: "center",
    },
    devAccountBtn: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: RADIUS.sm,
    },
    devAccountBtnText: {
      color: "#fff",
      fontSize: 12,
      fontWeight: "700",
    },
    devButton: {
      alignSelf: "center",
      padding: 8,
      borderWidth: 1,
      borderColor: colors.textMuted,
      borderStyle: "dashed",
      borderRadius: RADIUS.sm,
    },
    devButtonText: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: "600",
    },
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "center",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      gap: 6,
      marginTop: 20,
    },
    statusPillOnline: {
      backgroundColor: colors.success + "10",
      borderColor: colors.success + "20",
    },
    statusPillOffline: {
      backgroundColor: colors.error + "10",
      borderColor: colors.error + "20",
    },
    statusPillChecking: {
      backgroundColor: colors.surfaceSecondary,
      borderColor: colors.border,
    },
    statusDotWrapper: {
      width: 8,
      height: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      position: "absolute",
    },
    statusDotOnline: {
      backgroundColor: colors.success,
    },
    statusDotOffline: {
      backgroundColor: colors.error,
    },
    statusDotChecking: {
      backgroundColor: colors.textMuted,
    },
    statusDotPulse: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: colors.success,
      position: "absolute",
    },
    statusText: {
      fontSize: 11,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
  });
