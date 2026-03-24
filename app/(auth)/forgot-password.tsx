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
import {
  Mail,
  ArrowLeft,
  CheckCircle,
  Sparkles,
  Lock,
  ArrowRight,
} from "lucide-react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { FONTS } from "@/config/fonts";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ErrorAlert } from "@/components/ui";
import { useForgotPassword, useResetPassword } from "@/hooks/api/auth";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

type Step = 1 | 2 | 3 | 4;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const forgotMutation = useForgotPassword();
  const resetMutation = useResetPassword();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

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

  // Step 1: Send reset code
  const handleSendCode = async () => {
    if (!email) return;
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

  // OTP input handlers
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

  // Step 2: Verify OTP → go to step 3
  const handleVerifyOtp = () => {
    const code = otp.join("");
    if (code.length !== 6) {
      setError("Veuillez entrer le code complet à 6 chiffres");
      return;
    }
    setError(null);
    setStep(3);
  };

  // Step 3: Reset password
  const handleResetPassword = async () => {
    setError(null);
    if (password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères");
      return;
    }
    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas");
      return;
    }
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

  // Step 4: Success
  if (step === 4) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.successContainer}>
          <Animated.View
            entering={FadeInDown.delay(200).duration(600)}
            style={styles.successCard}
          >
            <View style={styles.successIcon}>
              <CheckCircle size={48} color={colors.accent} />
            </View>
            <Text style={styles.successTitle}>Mot de passe modifié !</Text>
            <Text style={styles.successMessage}>
              Votre mot de passe a été réinitialisé avec succès.
            </Text>
            <Button
              title="Se connecter"
              onPress={() => router.replace("/sign-in")}
              fullWidth
              style={styles.successButton}
            />
          </Animated.View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Back button */}
          <Animated.View entering={FadeInUp.delay(200).duration(600)}>
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <ArrowLeft size={22} color={colors.textPrimary} />
            </TouchableOpacity>
          </Animated.View>

          {/* Header */}
          <Animated.View
            entering={FadeInUp.delay(300).duration(600)}
            style={styles.header}
          >
            <Text style={styles.headerLabel}>MOT DE PASSE OUBLIÉ</Text>
            <Text style={styles.headerTitle}>
              {step === 1
                ? "Réinitialisation"
                : step === 2
                  ? "Vérification"
                  : "Nouveau mot de passe"}
            </Text>
            <Text style={styles.headerSubtitle}>
              {step === 1
                ? "Entrez votre email pour recevoir un code de vérification"
                : step === 2
                  ? `Entrez le code envoyé à ${email}`
                  : "Créez un nouveau mot de passe sécurisé"}
            </Text>
          </Animated.View>

          {/* Step 1: Email */}
          {step === 1 && (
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

              {error && (
                <ErrorAlert message={error} onDismiss={() => setError(null)} />
              )}

              <Button
                title="Envoyer le code"
                onPress={handleSendCode}
                isLoading={forgotMutation.isPending}
                disabled={!email}
                fullWidth
                style={[styles.sendButton, !email && styles.sendButtonDisabled]}
                icon={<ArrowRight size={18} color="white" />}
              />

              <Animated.View
                entering={FadeInUp.delay(500).duration(600)}
                style={styles.tipCard}
              >
                <Sparkles size={14} color={colors.accent} />
                <Text style={styles.tipText}>
                  Vérifiez vos spams si vous ne trouvez pas l&apos;email
                </Text>
              </Animated.View>
            </Animated.View>
          )}

          {/* Step 2: OTP */}
          {step === 2 && (
            <Animated.View
              entering={FadeInDown.delay(400).duration(600)}
              style={styles.formCard}
            >
              <Text style={styles.otpLabel}>Code de vérification</Text>
              <View style={styles.otpRow}>
                {otp.map((digit, index) => (
                  <TextInput
                    key={index}
                    ref={(ref) => {
                      otpRefs.current[index] = ref;
                    }}
                    style={[
                      styles.otpInput,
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
                  />
                ))}
              </View>

              <View style={styles.timerRow}>
                {canResend ? (
                  <TouchableOpacity onPress={handleResend}>
                    <Text style={styles.resendActiveText}>
                      Renvoyer le code
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.timerText}>
                    Renvoyer dans {formatTime(timer)}
                  </Text>
                )}
              </View>

              {error && (
                <ErrorAlert message={error} onDismiss={() => setError(null)} />
              )}

              <Button
                title="Vérifier"
                onPress={handleVerifyOtp}
                disabled={otp.join("").length !== 6}
                fullWidth
                style={[
                  styles.sendButton,
                  otp.join("").length !== 6 && styles.sendButtonDisabled,
                ]}
                icon={<ArrowRight size={18} color="white" />}
              />
            </Animated.View>
          )}

          {/* Step 3: New password */}
          {step === 3 && (
            <Animated.View
              entering={FadeInDown.delay(400).duration(600)}
              style={styles.formCard}
            >
              <Input
                label="Nouveau mot de passe"
                placeholder="••••••••"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  setError(null);
                }}
                isPassword
                icon={<Lock size={18} color={colors.textMuted} />}
                containerStyle={styles.inputContainer}
              />

              <Input
                label="Confirmer le mot de passe"
                placeholder="••••••••"
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  setError(null);
                }}
                isPassword
                icon={<Lock size={18} color={colors.textMuted} />}
                containerStyle={styles.inputContainer}
              />

              {/* Strength indicator */}
              {password.length > 0 && (
                <View style={styles.strengthContainer}>
                  <Text style={styles.strengthLabel}>
                    Force du mot de passe:
                  </Text>
                  <View style={styles.strengthBar}>
                    <View
                      style={[
                        styles.strengthFill,
                        {
                          width:
                            password.length < 6
                              ? "33%"
                              : password.length < 10
                                ? "66%"
                                : "100%",
                          backgroundColor:
                            password.length < 6
                              ? "#EF4444"
                              : password.length < 10
                                ? "#F59E0B"
                                : "#10B981",
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.strengthText,
                      {
                        color:
                          password.length < 6
                            ? "#EF4444"
                            : password.length < 10
                              ? "#F59E0B"
                              : "#10B981",
                      },
                    ]}
                  >
                    {password.length < 6
                      ? "Faible"
                      : password.length < 10
                        ? "Moyen"
                        : "Fort"}
                  </Text>
                </View>
              )}

              {error && (
                <ErrorAlert message={error} onDismiss={() => setError(null)} />
              )}

              <Button
                title="Réinitialiser"
                onPress={handleResetPassword}
                isLoading={resetMutation.isPending}
                disabled={!password || !confirmPassword}
                fullWidth
                style={[
                  styles.sendButton,
                  (!password || !confirmPassword) && styles.sendButtonDisabled,
                ]}
                icon={<ArrowRight size={18} color="white" />}
              />

              <Text style={styles.helpText}>
                Minimum 6 caractères recommandé
              </Text>
            </Animated.View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 40,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      marginBottom: 24,
    },
    header: {
      marginBottom: 24,
    },
    headerLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.accent,
      letterSpacing: 1.2,
      fontWeight: "700",
      marginBottom: 8,
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 28,
      color: colors.textPrimary,
      marginBottom: 8,
    },
    headerSubtitle: {
      fontSize: 15,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    formCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 24,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      marginBottom: 16,
    },
    inputContainer: {
      marginBottom: 20,
    },
    sendButton: {
      height: 52,
      borderRadius: 30,
      backgroundColor: colors.accent,
      marginBottom: 16,
    },
    sendButtonDisabled: {
      backgroundColor: colors.divider,
    },
    helpText: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: "center",
    },
    tipCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.accentLight,
      padding: 14,
      borderRadius: 16,
      marginTop: 8,
    },
    tipText: {
      flex: 1,
      fontSize: 13,
      color: colors.textPrimary,
    },

    // OTP
    otpLabel: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 16,
    },
    otpRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 8,
      marginBottom: 20,
    },
    otpInput: {
      flex: 1,
      height: 56,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: colors.surfaceTertiary,
      backgroundColor: colors.surface,
      textAlign: "center",
      fontSize: 22,
      fontFamily: FONTS.fredoka,
      color: colors.textPrimary,
    },
    otpInputFilled: {
      borderColor: colors.accent,
      backgroundColor: colors.accentLight,
    },
    timerRow: {
      alignItems: "center",
      marginBottom: 20,
    },
    timerText: {
      fontSize: 14,
      color: colors.textMuted,
    },
    resendActiveText: {
      fontSize: 14,
      color: colors.accent,
      fontWeight: "600",
    },

    // Strength
    strengthContainer: {
      marginBottom: 16,
    },
    strengthLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 8,
    },
    strengthBar: {
      height: 4,
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 2,
      overflow: "hidden",
      marginBottom: 4,
    },
    strengthFill: {
      height: "100%",
      borderRadius: 2,
    },
    strengthText: {
      fontSize: 12,
      fontWeight: "600",
    },

    // Success
    successContainer: {
      flex: 1,
      justifyContent: "center",
      paddingHorizontal: 24,
    },
    successCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 24,
      padding: 24,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    successIcon: {
      width: 80,
      height: 80,
      borderRadius: 24,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 20,
    },
    successTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: colors.textPrimary,
      marginBottom: 12,
      textAlign: "center",
    },
    successMessage: {
      fontSize: 15,
      color: colors.textSecondary,
      textAlign: "center",
      marginBottom: 24,
    },
    successButton: {
      height: 52,
      borderRadius: 30,
      backgroundColor: colors.accent,
    },
  });
