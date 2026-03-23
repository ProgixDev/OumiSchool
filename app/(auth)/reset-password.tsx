import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Check, Mail, Lock } from "lucide-react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { FONTS } from "@/config/fonts";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ErrorAlert } from "@/components/ui";
import { useResetPassword, useForgotPassword } from "@/hooks/api/auth";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

export default function OTPVerificationScreen() {
  const router = useRouter();
  const resetPasswordMutation = useResetPassword();
  const forgotPasswordMutation = useForgotPassword();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [timer, setTimer] = useState(120);
  const [canResend, setCanResend] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const inputRefs = useRef<(TextInput | null)[]>([]);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleOtpChange = (value: string, index: number) => {
    if (value && !/^\d+$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    setError("");

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const otpCode = otp.join("");

    if (!email) {
      setEmailError("Veuillez entrer votre email");
      return;
    }
    setEmailError("");

    if (otpCode.length !== 6) {
      setError("Veuillez entrer le code complet");
      return;
    }

    if (!password) {
      setPasswordError("Veuillez entrer un mot de passe");
      return;
    }

    if (password.length < 6) {
      setPasswordError("Le mot de passe doit contenir au moins 6 caractères");
      return;
    }

    if (password !== confirmPassword) {
      setPasswordError("Les mots de passe ne correspondent pas");
      return;
    }
    setPasswordError("");

    setIsLoading(true);
    setError("");

    try {
      await resetPasswordMutation.mutateAsync({
        token: "",
        email,
        code: otpCode,
        password,
      });
      router.replace("/sign-in");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (!canResend) return;

    if (!email) {
      setEmailError("Veuillez entrer votre email");
      return;
    }
    setEmailError("");

    try {
      await forgotPasswordMutation.mutateAsync(email);
      setTimer(120);
      setCanResend(false);
      setError("");
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'envoi");
    }
  };

  const isOtpComplete = otp.every((digit) => digit !== "");
  const isFormValid = email && isOtpComplete && password && confirmPassword;

  return (
    <SafeAreaView style={styles.container}>
      {/* Boule violette décorative */}
      <View style={styles.purpleBlob} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Bouton retour */}
          <Animated.View entering={FadeInUp.delay(200).duration(600)}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
            >
              <ArrowLeft size={22} color={colors.textPrimary} />
            </TouchableOpacity>
          </Animated.View>

          {/* Header */}
          <Animated.View
            entering={FadeInUp.delay(300).duration(600)}
            style={styles.header}
          >
            <Text style={styles.headerLabel}>VÉRIFICATION</Text>
            <Text style={styles.headerTitle}>Code de vérification</Text>
            <Text style={styles.headerSubtitle}>
              Entrez le code à 6 chiffres envoyé à votre email
            </Text>
          </Animated.View>

          {/* Carte OTP */}
          <Animated.View
            entering={FadeInDown.delay(400).duration(600)}
            style={styles.otpCard}
          >
            {/* Email input */}
            <Input
              label="Email"
              placeholder="votre@email.com"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setEmailError("");
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              icon={<Mail size={18} color={colors.textMuted} />}
              containerStyle={styles.inputContainer}
              error={emailError}
            />

            {/* Champs OTP */}
            <View style={styles.otpContainer}>
              {otp.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => {
                    inputRefs.current[index] = ref;
                  }}
                  style={[
                    styles.otpInput,
                    digit && styles.otpInputFilled,
                    error && styles.otpInputError,
                  ]}
                  value={digit}
                  onChangeText={(value) => handleOtpChange(value, index)}
                  onKeyPress={(e) => handleKeyPress(e, index)}
                  keyboardType="number-pad"
                  maxLength={1}
                  selectTextOnFocus
                  autoFocus={index === 0 && !email}
                />
              ))}
            </View>

            {/* Password input */}
            <Input
              label="Nouveau mot de passe"
              placeholder="Entrez votre mot de passe"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setPasswordError("");
              }}
              isPassword
              icon={<Lock size={18} color={colors.textMuted} />}
              containerStyle={styles.inputContainer}
              error={passwordError}
            />

            {/* Confirm Password input */}
            <Input
              label="Confirmer le mot de passe"
              placeholder="Confirmez votre mot de passe"
              value={confirmPassword}
              onChangeText={(value) => {
                setConfirmPassword(value);
                setPasswordError("");
              }}
              isPassword
              icon={<Lock size={18} color={colors.textMuted} />}
              containerStyle={styles.inputContainer}
            />

            {/* Message d'erreur */}
            {error && (
              <ErrorAlert message={error} onDismiss={() => setError("")} />
            )}

            {/* Timer / Renvoyer */}
            <View style={styles.resendContainer}>
              {!canResend ? (
                <Text style={styles.timerText}>
                  Renvoyer dans{" "}
                  <Text style={styles.timerHighlight}>{formatTime(timer)}</Text>
                </Text>
              ) : (
                <TouchableOpacity onPress={handleResend}>
                  <Text style={styles.resendText}>Renvoyer le code</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Bouton de vérification */}
            <Button
              title="Réinitialiser le mot de passe"
              onPress={handleVerify}
              isLoading={isLoading}
              disabled={!isFormValid}
              fullWidth
              style={[
                styles.verifyButton,
                !isFormValid && styles.verifyButtonDisabled,
              ]}
              icon={<Check size={18} color="white" />}
            />

            {/* Lien d'aide */}
            <Text style={styles.helpText}>
              Vous n&apos;avez pas reçu le code ?{" "}
              <Text
                style={styles.helpLink}
                onPress={() => console.log("Contact support")}
              >
                Contactez-nous
              </Text>
            </Text>
          </Animated.View>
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
      position: "relative",
    },
    // Boule violette décorative
    purpleBlob: {
      position: "absolute",
      width: 300,
      height: 300,
      borderRadius: 150,
      backgroundColor: colors.accent,
      top: -100,
      right: -100,
      opacity: 0.1,
      zIndex: 0,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 40,
      zIndex: 1,
    },

    // Bouton retour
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

    // Header
    header: {
      marginBottom: 32,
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

    // Carte OTP
    otpCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 24,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      marginBottom: 16,
    },

    // Input
    inputContainer: {
      marginBottom: 16,
    },

    // Champs OTP
    otpContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 20,
      gap: 8,
    },
    otpInput: {
      flex: 1,
      height: 60,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      borderRadius: 12,
      textAlign: "center",
      fontSize: 24,
      fontFamily: FONTS.fredoka,
      color: colors.textPrimary,
      backgroundColor: colors.surface,
    },
    otpInputFilled: {
      borderColor: colors.accent,
    },
    otpInputError: {
      borderColor: "#EF4444",
    },

    // Resend
    resendContainer: {
      alignItems: "center",
      marginBottom: 16,
    },
    timerText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    timerHighlight: {
      fontWeight: "700",
      color: colors.accent,
    },
    resendText: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.accent,
    },

    // Bouton
    verifyButton: {
      height: 52,
      borderRadius: 30,
      backgroundColor: colors.accent,
      marginBottom: 20,
    },
    verifyButtonDisabled: {
      backgroundColor: colors.divider,
    },

    // Help
    helpText: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
    },
    helpLink: {
      fontWeight: "700",
      color: colors.accent,
    },
  });
