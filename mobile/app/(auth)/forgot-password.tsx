import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, CheckCircle } from "lucide-react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  interpolateColor,
} from "react-native-reanimated";

import { FONTS } from "@/config/fonts";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ErrorAlert } from "@/components/ui";
import { BlobBackground } from "@/components/ui/BlobBackground";
import { ThemeSelector } from "@/components/ThemeSelector";
import { BrandingLogo } from "@/components/BrandingLogo";
import { useForgotPassword, useResetPassword } from "@/hooks/api/auth";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import { Colors } from "@/constants/theme";
import { RADIUS, SPACING } from "@/constants/tokens";
import {
  forgotPasswordStep1Schema,
  forgotPasswordStep3Schema,
} from "@/utils/validation";
import { useThemeTransition } from "@/components/providers/ThemeTransitionProvider";

type Step = 1 | 2 | 3 | 4;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const forgotMutation = useForgotPassword();
  const resetMutation = useResetPassword();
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

  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  // OTP state
  const [otp, setOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const otpRefs = useRef<(TextInput | null)[]>([]);
  const [timer, setTimer] = useState(120);
  const [canResend, setCanResend] = useState(false);

  // Password state
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Validation
  const validationStep1 = useMemo(() => {
    const result = forgotPasswordStep1Schema.safeParse({ email });
    return {
      success: result.success,
      errors: !result.success ? result.error.flatten().fieldErrors : {},
    };
  }, [email]);

  const validationStep3 = useMemo(() => {
    const result = forgotPasswordStep3Schema.safeParse({
      password,
      confirmPassword,
    });
    return {
      success: result.success,
      errors: !result.success ? result.error.flatten().fieldErrors : {},
    };
  }, [password, confirmPassword]);

  // Timer for OTP
  useEffect(() => {
    if (step !== 2 || canResend) return;
    if (timer <= 0) {
      setCanResend(true);
      return;
    }
    const interval = setInterval(() => setTimer((t) => t - 1), 1000);
    return () => clearInterval(interval);
  }, [step, timer, canResend]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleSendCode = async () => {
    if (!validationStep1.success) return;
    setError(null);
    try {
      await forgotMutation.mutateAsync(email);
      setStep(2);
      setTimer(120);
      setCanResend(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'envoi");
    }
  };

  const handleOtpChange = (text: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = text;
    setOtp(newOtp);
    if (text && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (key: string, index: number) => {
    if (key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleResend = async () => {
    setError(null);
    try {
      await forgotMutation.mutateAsync(email);
      setTimer(120);
      setCanResend(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors du renvoi du code",
      );
    }
  };

  const handleVerifyOtp = () => {
    const code = otp.join("");
    if (code.length !== 6) {
      setError("Veuillez entrer le code complet à 6 chiffres");
      return;
    }
    setError(null);
    setStep(3);
  };

  const handleResetPassword = async () => {
    if (!validationStep3.success) return;
    setError(null);
    try {
      await resetMutation.mutateAsync({
        token: "",
        email,
        code: otp.join(""),
        password,
      });
      setStep(4);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erreur lors de la réinitialisation",
      );
    }
  };

  const handleBack = () => {
    if (step === 1) {
      router.back();
    } else if (step === 2) {
      setStep(1);
      setOtp(["", "", "", "", "", ""]);
    } else if (step === 3) {
      setStep(2);
    }
  };

  if (step === 4) {
    return (
      <Animated.View style={[styles.container, animatedContainerStyle]}>
        <SafeAreaView style={{ flex: 1 }}>
          <BlobBackground />
          <View style={styles.successContainer}>
            <Animated.View
              entering={FadeInDown.delay(200).duration(800)}
              style={styles.successContent}
            >
              <CheckCircle size={64} color={colors.accent} />
              <Text
                style={[styles.successTitle, { color: colors.textPrimary }]}
              >
                Succès !
              </Text>
              <Text
                style={[styles.successMessage, { color: colors.textSecondary }]}
              >
                Votre mot de passe a été réinitialisé.
              </Text>
              <Button
                title="Se connecter"
                onPress={() => router.replace("/sign-in")}
                fullWidth
                style={styles.mainButton}
              />
            </Animated.View>
          </View>
        </SafeAreaView>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.container, animatedContainerStyle]}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <BlobBackground />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              activeOpacity={0.7}
              accessibilityLabel="Retour"
              accessibilityRole="button"
              accessibilityHint="Retourne à l'écran précédent"
            >
              <ArrowLeft size={22} color={colors.textPrimary} />
            </TouchableOpacity>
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
                    {step === 1
                      ? "Mot de passe oublié ?"
                      : step === 2
                        ? "Vérification"
                        : "Nouveau mot de passe"}
                  </Text>
                  <Text
                    style={[
                      styles.headerSubtitle,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {step === 1
                      ? "Entrez votre email pour recevoir un code de vérification"
                      : step === 2
                        ? `Entrez le code envoyé à ${email}`
                        : "Créez un nouveau mot de passe sécurisé"}
                  </Text>
                </Animated.View>
              </View>
              {/* Form Content */}
              <Animated.View
                entering={FadeInDown.delay(200).springify()}
                style={styles.formContainer}
              >
                {step === 1 && (
                  <>
                    <Input
                      placeholder="Email"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      containerStyle={styles.inputContainer}
                      style={styles.input}
                      error={
                        email.length > 0
                          ? validationStep1.errors.email?.[0]
                          : undefined
                      }
                    />

                    {error && (
                      <ErrorAlert
                        message={error}
                        onDismiss={() => setError(null)}
                      />
                    )}

                    <Button
                      title="Envoyer le code"
                      onPress={handleSendCode}
                      isLoading={forgotMutation.isPending}
                      disabled={!validationStep1.success}
                      fullWidth
                      style={styles.mainButton}
                      accessibilityRole="button"
                      accessibilityState={{
                        disabled: !validationStep1.success,
                        busy: forgotMutation.isPending,
                      }}
                    />
                  </>
                )}

                {step === 2 && (
                  <>
                    <Text
                      style={[styles.stepTitle, { color: colors.textPrimary }]}
                    >
                      Code de vérification
                    </Text>
                    <View
                      style={styles.otpRow}
                      accessibilityLabel="Entrée du code de vérification à 6 chiffres"
                    >
                      {otp.map((digit, index) => (
                        <TextInput
                          key={index}
                          ref={(el) => {
                            otpRefs.current[index] = el;
                          }}
                          style={[
                            styles.otpInput,
                            { color: colors.textPrimary },
                            digit ? styles.otpInputFilled : null,
                          ]}
                          value={digit}
                          onChangeText={(text) =>
                            handleOtpChange(text.replace(/[^0-9]/g, ""), index)
                          }
                          onKeyPress={({ nativeEvent }) =>
                            handleOtpKeyPress(nativeEvent.key, index)
                          }
                          keyboardType="number-pad"
                          maxLength={1}
                          selectTextOnFocus
                          placeholder="•"
                          placeholderTextColor={colors.textMuted}
                          accessibilityLabel={`Chiffre ${index + 1}`}
                        />
                      ))}
                    </View>

                    <View style={styles.timerRow}>
                      {canResend ? (
                        <TouchableOpacity
                          onPress={handleResend}
                          activeOpacity={0.6}
                          accessibilityRole="button"
                          accessibilityLabel="Renvoyer le code"
                        >
                          <Text
                            style={[
                              styles.resendActiveText,
                              { color: colors.accent },
                            ]}
                          >
                            Renvoyer le code
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <Text
                          style={[
                            styles.timerText,
                            { color: colors.textMuted },
                          ]}
                          accessibilityLabel={`Renvoyer le code possible dans ${formatTime(timer)}`}
                        >
                          Renvoyer dans {formatTime(timer)}
                        </Text>
                      )}
                    </View>

                    {error && (
                      <ErrorAlert
                        message={error}
                        onDismiss={() => setError(null)}
                      />
                    )}

                    <Button
                      title="Vérifier le code"
                      onPress={handleVerifyOtp}
                      disabled={otp.join("").length !== 6}
                      fullWidth
                      style={styles.mainButton}
                      accessibilityRole="button"
                      accessibilityState={{
                        disabled: otp.join("").length !== 6,
                      }}
                    />
                  </>
                )}

                {step === 3 && (
                  <>
                    <Input
                      placeholder="Nouveau mot de passe"
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        setError(null);
                      }}
                      isPassword
                      containerStyle={styles.inputContainer}
                      style={styles.input}
                      error={
                        password.length > 0
                          ? validationStep3.errors.password?.[0]
                          : undefined
                      }
                    />

                    <Input
                      placeholder="Confirmer"
                      value={confirmPassword}
                      onChangeText={(text) => {
                        setConfirmPassword(text);
                        setError(null);
                      }}
                      isPassword
                      containerStyle={styles.inputContainer}
                      style={styles.input}
                      error={
                        confirmPassword.length > 0
                          ? validationStep3.errors.confirmPassword?.[0]
                          : undefined
                      }
                    />

                    {error && (
                      <ErrorAlert
                        message={error}
                        onDismiss={() => setError(null)}
                      />
                    )}

                    <Button
                      title="Réinitialiser"
                      onPress={handleResetPassword}
                      isLoading={resetMutation.isPending}
                      disabled={!validationStep3.success}
                      fullWidth
                      style={styles.mainButton}
                      accessibilityRole="button"
                      accessibilityState={{
                        disabled: !validationStep3.success,
                        busy: resetMutation.isPending,
                      }}
                    />
                  </>
                )}
              </Animated.View>
            </View>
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
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 12,
      zIndex: 10,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceSecondary + "80",
      justifyContent: "center",
      alignItems: "center",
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
      width: 100,
      height: 100,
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
    mainButton: {
      height: 52,
      borderRadius: RADIUS.md,
      backgroundColor: colors.accent,
      marginTop: SPACING.md,
      shadowColor: colors.accent,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 4,
    },
    stepTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: SPACING.lg,
      textAlign: "center",
    },
    otpRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: SPACING.sm,
      marginBottom: SPACING.lg,
    },
    otpInput: {
      flex: 1,
      height: 52,
      borderRadius: RADIUS.md,
      borderWidth: 1.5,
      borderColor: colors.border + "60",
      backgroundColor: colors.surfaceSecondary + "90",
      textAlign: "center",
      fontSize: 20,
      fontFamily: FONTS.fredoka,
      color: colors.textPrimary,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    otpInputFilled: {
      borderColor: colors.accent,
      backgroundColor: colors.surfaceSecondary,
    },
    timerRow: {
      alignItems: "center",
      marginBottom: SPACING.lg,
    },
    timerText: {
      fontSize: 13,
      color: colors.textMuted,
    },
    resendActiveText: {
      fontSize: 14,
      color: colors.accent,
      fontWeight: "700",
    },
    successContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: SPACING.xxl,
    },
    successContent: {
      alignItems: "center",
      width: "100%",
    },
    successTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: colors.textPrimary,
      marginTop: SPACING.lg,
      marginBottom: SPACING.sm,
    },
    successMessage: {
      fontSize: 15,
      color: colors.textSecondary,
      textAlign: "center",
      marginBottom: SPACING.xl,
    },
  });
