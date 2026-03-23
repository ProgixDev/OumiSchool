import React, { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { resourceKeys } from "@/hooks/api/resources/keys";
import { subscriptionKeys } from "@/hooks/api/subscriptions/keys";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  CreditCard,
  Check,
  Crown,
  Users,
  Baby,
  Heart,
  Headphones,
  BarChart3,
  Calendar,
  Zap,
  Download,
  AlertCircle,
  ChevronRight,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Minus,
  Plus,
} from "lucide-react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { SPACING, RADIUS, SHADOWS } from "@/constants/tokens";
import { FeedbackModal, BottomSheet } from "@/components/ui";
import { usePayment } from "@/hooks/usePayment";
import {
  useCurrentSubscription,
  useSubscriptionPlans,
  useCancelSubscription,
  useSubscriptionChangePreview,
} from "@/hooks/api/subscriptions";
import type { SubscriptionPlan } from "@/hooks/api/subscriptions";
import { usePaymentMethods, useParentOrders } from "@/hooks/api/payments";
import type { Order } from "@/hooks/api/payments";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatAmount(cents: number) {
  return `${(cents / 100).toFixed(0)}\u20AC`;
}

function statusLabel(status: string) {
  if (status === "PAID") return "Payé";
  if (status === "PENDING") return "En attente";
  if (status === "FAILED") return "Échoué";
  if (status === "REFUNDED") return "Remboursé";
  return status;
}

function statusColor(status: string) {
  if (status === "PAID") return { bg: "#D1FAE5", text: "#065F46" };
  if (status === "FAILED") return { bg: "#FEE2E2", text: "#991B1B" };
  if (status === "REFUNDED") return { bg: "#FEF3C7", text: "#92400E" };
  return { bg: "#F1F5F9", text: "#64748B" };
}

function subscriptionStatusLabel(status: string) {
  if (status === "ACTIVE") return "Actif";
  if (status === "CANCELLED") return "Annulé";
  if (status === "EXPIRED") return "Expiré";
  return "Inactif";
}

function subscriptionStatusColor(status: string) {
  if (status === "ACTIVE") return { bg: "#D1FAE5", text: "#065F46" };
  if (status === "CANCELLED") return { bg: "#FEF3C7", text: "#92400E" };
  if (status === "EXPIRED") return { bg: "#FEE2E2", text: "#991B1B" };
  return { bg: "#F1F5F9", text: "#64748B" };
}

interface PricingPlan {
  id: string;
  serverPlanId: string;
  name: string;
  price: number;
  billingPeriod: "month" | "year";
  description: string;
  features: string[];
  isPopular?: boolean;
  targetAudience?: string;
  maxChildren: number | null;
  includesFreeResources: boolean;
  includesPaidResources: boolean;
  maxResourceDownloads: number;
  hasPrioritySupport: boolean;
  hasAdvancedAnalytics: boolean;
}

function buildDisplayPlans(serverPlans: SubscriptionPlan[]): PricingPlan[] {
  return serverPlans.map((plan, index) => {
    const planFeatures: string[] = [];

    if (plan.maxChildren === null) {
      planFeatures.push("Enfants illimités");
    } else if (plan.maxChildren === 1) {
      planFeatures.push("1 enfant");
    } else {
      planFeatures.push(`Jusqu'à ${plan.maxChildren} enfants`);
    }

    if (plan.includesFreeResources) {
      planFeatures.push("Ressources gratuites");
    }
    if (plan.includesPaidResources) {
      planFeatures.push("Ressources payantes incluses");
    }
    if (plan.maxResourceDownloads > 0) {
      planFeatures.push(`${plan.maxResourceDownloads} téléchargements/mois`);
    }
    if (plan.hasPrioritySupport) {
      planFeatures.push("Support prioritaire");
    }
    if (plan.hasAdvancedAnalytics) {
      planFeatures.push("Analytics avancés");
    }

    let targetAudience: string | undefined;
    if (plan.maxChildren === 1) {
      targetAudience = "Idéal pour 1 enfant";
    } else if (plan.maxChildren === 3) {
      targetAudience = "Pour les familles";
    } else if (plan.maxChildren === null) {
      targetAudience = "Pour les grandes familles";
    }

    return {
      id: `${plan.id}-monthly`,
      serverPlanId: plan.id,
      name: plan.name,
      price: plan.price,
      billingPeriod: "month" as const,
      description: plan.description || "",
      features: planFeatures,
      isPopular: serverPlans.length >= 3 && index === 1,
      targetAudience,
      maxChildren: plan.maxChildren,
      includesFreeResources: plan.includesFreeResources,
      includesPaidResources: plan.includesPaidResources,
      maxResourceDownloads: plan.maxResourceDownloads,
      hasPrioritySupport: plan.hasPrioritySupport,
      hasAdvancedAnalytics: plan.hasAdvancedAnalytics,
    };
  });
}

interface PlanCardProps {
  id: string;
  name: string;
  price: number;
  currency?: string;
  features: string[];
  isPopular?: boolean;
  isCurrent?: boolean;
  isProcessing?: boolean;
  targetAudience?: string;
  hasPrioritySupport?: boolean;
  hasAdvancedAnalytics?: boolean;
  onSelect: (planId: string) => void;
  changeType?: "upgrade" | "downgrade" | null;
  amountDueCents?: number;
  creditDays?: number;
}

const PlanCard: React.FC<PlanCardProps> = ({
  id,
  name,
  price,
  currency = "€",
  features,
  isPopular = false,
  isCurrent = false,
  isProcessing = false,
  targetAudience,
  hasPrioritySupport = false,
  hasAdvancedAnalytics = false,
  onSelect,
  changeType,
  amountDueCents,
  creditDays,
}) => {
  const { colors } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);

  const getAudienceIcon = () => {
    if (!targetAudience) return null;
    if (
      targetAudience.includes("famille") ||
      targetAudience.includes("2 enfants")
    ) {
      return <Users size={14} color={colors.primary} />;
    }
    if (
      targetAudience.includes("enfant") ||
      targetAudience.includes("1 enfant")
    ) {
      return <Baby size={14} color={colors.primary} />;
    }
    return <Heart size={14} color={colors.primary} />;
  };

  return (
    <View
      style={[
        s.planCardContainer,
        isPopular && s.planCardPopular,
        isCurrent && s.planCardCurrent,
      ]}
    >
      {isPopular && (
        <View style={s.popularBadgeContainer}>
          <View style={s.popularBadge}>
            <Sparkles size={12} color="white" />
            <Text style={s.popularBadgeText}>Le plus populaire</Text>
          </View>
        </View>
      )}

      {isCurrent && (
        <View style={s.currentBadge}>
          <Text style={s.currentBadgeText}>Plan actuel</Text>
        </View>
      )}

      <View style={s.planCardContent}>
        <View style={s.planHeader}>
          <Text style={[s.planName, isPopular && s.planNamePopular]}>
            {name}
          </Text>
          {targetAudience && (
            <View style={s.targetAudienceContainer}>
              {getAudienceIcon()}
              <Text style={s.targetAudienceText}>{targetAudience}</Text>
            </View>
          )}
        </View>

        <View style={s.pricingSection}>
          <View style={s.priceRow}>
            <Text style={s.currency}>{currency}</Text>
            <Text style={[s.price, isPopular && s.pricePopular]}>
              {price}
            </Text>
            <Text style={s.period}>/mois</Text>
          </View>
        </View>

        <View style={s.featuresSection}>
          {features.map((feature, index) => (
            <View key={index} style={s.featureRow}>
              <View
                style={[s.checkIcon, isPopular && s.checkIconPopular]}
              >
                <Check size={14} color="white" strokeWidth={3} />
              </View>
              <Text style={s.featureText}>{feature}</Text>
            </View>
          ))}
        </View>

        {(hasPrioritySupport || hasAdvancedAnalytics) && (
          <View style={s.badgesSection}>
            {hasPrioritySupport && (
              <View style={s.badge}>
                <Headphones size={12} color={colors.primary} />
                <Text style={s.badgeText}>Support prioritaire</Text>
              </View>
            )}
            {hasAdvancedAnalytics && (
              <View style={s.badge}>
                <BarChart3 size={12} color={colors.primary} />
                <Text style={s.badgeText}>Analytics</Text>
              </View>
            )}
          </View>
        )}

        {changeType === "upgrade" && amountDueCents !== undefined && (
          <View style={s.changePreviewBanner}>
            <TrendingUp size={14} color={colors.primary} />
            <Text style={s.changePreviewText}>
              {amountDueCents === 0
                ? "Passage gratuit (crédit appliqué)"
                : `Aujourd'hui : ${(amountDueCents / 100).toFixed(2)} € (crédit déduit)`}
            </Text>
          </View>
        )}
        {changeType === "downgrade" && creditDays !== undefined && (
          <View
            style={[s.changePreviewBanner, s.changePreviewDowngrade]}
          >
            <TrendingDown size={14} color={COLORS.warning} />
            <Text
              style={[
                s.changePreviewText,
                s.changePreviewDowngradeText,
              ]}
            >
              {`+${creditDays} jours offerts grâce à votre crédit`}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[
            s.selectButton,
            isPopular && s.selectButtonPopular,
            isCurrent && s.selectButtonCurrent,
            isProcessing && s.selectButtonProcessing,
          ]}
          onPress={() => onSelect(id)}
          activeOpacity={0.8}
          disabled={isCurrent || isProcessing}
        >
          {isProcessing ? (
            <ActivityIndicator size="small" color="white" />
          ) : isCurrent ? (
            <Text style={s.selectButtonTextCurrent}>Plan actuel</Text>
          ) : (
            <>
              {changeType === "upgrade" && (
                <TrendingUp
                  size={16}
                  color={isPopular ? "white" : colors.primary}
                />
              )}
              {changeType === "downgrade" && (
                <TrendingDown size={16} color={colors.textSecondary} />
              )}
              {!changeType && isPopular && (
                <Sparkles size={18} color="white" />
              )}
              <Text
                style={[
                  s.selectButtonText,
                  isPopular && s.selectButtonTextPopular,
                ]}
              >
                {changeType === "upgrade"
                  ? "Passer à cette offre"
                  : changeType === "downgrade"
                    ? "Rétrograder"
                    : isPopular
                      ? "Commencer maintenant"
                      : "Choisir cette offre"}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default function ParentSubscriptionScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data: subscription, isLoading: subLoading } =
    useCurrentSubscription();
  const { data: serverPlans = [], isLoading: plansLoading } =
    useSubscriptionPlans();
  const { data: paymentMethods = [] } = usePaymentMethods();
  const { data: allOrders = [] } = useParentOrders();
  const cancelSubscription = useCancelSubscription();
  const { payForSubscription } = usePayment();

  const [processingPlanId, setProcessingPlanId] = useState<string | null>(null);
  const [previewPlanId, setPreviewPlanId] = useState<string | null>(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [pendingPlanId, setPendingPlanId] = useState<string | null>(null);

  const { data: preview, isLoading: previewLoading } =
    useSubscriptionChangePreview(previewPlanId);

  const [feedback, setFeedback] = useState<{
    visible: boolean;
    type: "error" | "success" | "info" | "warning";
    title: string;
    message: string;
    primaryLabel?: string;
    onPrimaryPress?: () => void;
  } | null>(null);

  const showFeedback = (
    type: "error" | "success" | "info" | "warning",
    title: string,
    message: string,
    opts?: { primaryLabel?: string; onPrimaryPress?: () => void },
  ) => {
    setFeedback({ visible: true, type, title, message, ...opts });
  };
  const closeFeedback = () => setFeedback(null);

  const plans = buildDisplayPlans(serverPlans);

  const subscriptionOrders: Order[] = allOrders.filter(
    (o) => o.type === "SUBSCRIPTION" && o.status === "PAID",
  );

  const defaultMethod =
    paymentMethods.find((m) => m.isDefault) ?? paymentMethods[0];

  const confirmAndPay = async (serverPlanId: string) => {
    setConfirmVisible(false);
    setProcessingPlanId(serverPlanId);
    try {
      const { success } = await payForSubscription(serverPlanId);
      if (success) {
        showFeedback(
          "success",
          "Abonnement mis à jour !",
          preview?.isDowngrade
            ? `Votre abonnement a été rétrogradé vers "${preview.targetPlanName}". Votre crédit a été converti en ${Math.round((preview.creditCents / Math.round(preview.targetPlanPrice * 100)) * 30)} jours supplémentaires.`
            : "Votre abonnement a été activé avec succès. Bienvenue !",
          {
            primaryLabel: "Super !",
            onPrimaryPress: () => {
              closeFeedback();
              qc.invalidateQueries({ queryKey: subscriptionKeys.all });
              qc.invalidateQueries({ queryKey: resourceKeys.lists() });
            },
          },
        );
      } else {
        showFeedback(
          "error",
          "Échec du paiement",
          "Le paiement n'a pas pu être traité. Veuillez réessayer ou contacter le support.",
          {
            primaryLabel: "Réessayer",
            onPrimaryPress: () => {
              closeFeedback();
              confirmAndPay(serverPlanId);
            },
          },
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur inconnue";
      showFeedback(
        "error",
        "Erreur",
        `Une erreur s'est produite : ${message}`,
      );
    } finally {
      setProcessingPlanId(null);
      setPendingPlanId(null);
      setPreviewPlanId(null);
    }
  };

  const handleSelectPlan = (serverPlanId: string) => {
    if (!subscription) {
      confirmAndPay(serverPlanId);
      return;
    }
    setPendingPlanId(serverPlanId);
    setPreviewPlanId(serverPlanId);
    setConfirmVisible(true);
  };

  const handleCancelSubscription = () => {
    if (!subscription || subscription.status === "CANCELLED") return;
    showFeedback(
      "warning",
      "Annuler l'abonnement",
      "Êtes-vous sûr de vouloir annuler ? Vous garderez l'accès jusqu'à la fin de la période en cours.",
      {
        primaryLabel: "Oui, annuler",
        onPrimaryPress: async () => {
          closeFeedback();
          try {
            await cancelSubscription.mutateAsync();
            showFeedback(
              "success",
              "Abonnement annulé",
              "Vous gardez l'accès jusqu'au " +
                formatDate(subscription.expiresAt),
            );
          } catch (err) {
            showFeedback(
              "error",
              "Erreur",
              err instanceof Error
                ? err.message
                : "Impossible d'annuler l'abonnement",
            );
          }
        },
      },
    );
  };

  if (subLoading || plansLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <ArrowLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Abonnement</Text>
          <View style={styles.headerRight}>
            <Crown size={16} color={colors.accent} />
          </View>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.purpleBlob} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <ArrowLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Abonnement</Text>
          <View style={styles.headerRight}>
            <Crown size={16} color={colors.accent} />
          </View>
        </View>

        {/* Plan actuel */}
        {subscription ? (
          <Animated.View
            entering={FadeInDown.delay(100).duration(400)}
            style={styles.currentPlanCard}
          >
            <View style={styles.currentPlanHeader}>
              <View style={styles.currentPlanIcon}>
                <Crown size={20} color={colors.accent} />
              </View>
              <Text style={styles.currentPlanName}>
                {subscription.plan.name}
              </Text>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: subscriptionStatusColor(
                      subscription.status,
                    ).bg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    {
                      color: subscriptionStatusColor(subscription.status).text,
                    },
                  ]}
                >
                  {subscriptionStatusLabel(subscription.status)}
                </Text>
              </View>
            </View>
            <Text style={styles.currentPlanPrice}>
              {subscription.plan.price}\u20AC / mois
            </Text>
            <View style={styles.currentPlanStats}>
              {subscription.plan.maxChildren != null && (
                <View style={styles.currentPlanStat}>
                  <Users size={14} color={colors.textSecondary} />
                  <Text style={styles.currentPlanStatText}>
                    {subscription.plan.maxChildren === 0
                      ? "Illimité"
                      : `${subscription.plan.maxChildren} enfant(s)`}
                  </Text>
                </View>
              )}
              {subscription.plan.maxChildren != null && (
                <View style={styles.statDivider} />
              )}
              <View style={styles.currentPlanStat}>
                <Calendar size={14} color={colors.textSecondary} />
                <Text style={styles.currentPlanStatText}>
                  {subscription.status === "CANCELLED"
                    ? `Accès jusqu'au ${formatDate(subscription.expiresAt)}`
                    : `Renouvellement le ${formatDate(subscription.expiresAt)}`}
                </Text>
              </View>
            </View>
          </Animated.View>
        ) : (
          <Animated.View
            entering={FadeInDown.delay(100).duration(400)}
            style={styles.noPlanCard}
          >
            <AlertCircle size={32} color={colors.textMuted} />
            <Text style={styles.noPlanTitle}>Aucun abonnement actif</Text>
            <Text style={styles.noPlanText}>
              Choisissez un plan pour accéder à toutes les fonctionnalités
            </Text>
          </Animated.View>
        )}

        {/* Plans disponibles */}
        <Animated.View
          entering={FadeInDown.delay(200).duration(400)}
          style={styles.section}
        >
          <View style={styles.sectionHeader}>
            <Zap size={16} color={colors.accent} />
            <Text style={styles.sectionTitle}>Choisissez votre formule</Text>
          </View>
          <Text style={styles.sectionSubtitle}>
            Facile à annuler à tout moment
          </Text>
          {plans.map((plan, index) => {
            const isCurrent =
              subscription?.planId === plan.serverPlanId &&
              subscription?.status === "ACTIVE";
            let changeType: "upgrade" | "downgrade" | null = null;
            if (!isCurrent && subscription?.status === "ACTIVE") {
              changeType =
                plan.price > (subscription.plan.price ?? 0)
                  ? "upgrade"
                  : "downgrade";
            }
            const creditDays =
              changeType === "downgrade" && subscription
                ? (() => {
                    const now = new Date();
                    const exp = new Date(subscription.expiresAt);
                    const start = new Date(subscription.startedAt);
                    const totalDays =
                      Math.round(
                        (exp.getTime() - start.getTime()) / 86_400_000,
                      ) || 30;
                    const daysLeft = Math.ceil(
                      Math.max(0, exp.getTime() - now.getTime()) /
                        86_400_000,
                    );
                    const creditCents = Math.round(
                      (daysLeft / totalDays) *
                        Math.round(
                          (subscription.plan.price ?? 0) * 100,
                        ),
                    );
                    return Math.round(
                      (creditCents / Math.round(plan.price * 100)) * 30,
                    );
                  })()
                : undefined;
            const amountDueCents =
              changeType === "upgrade" && subscription
                ? (() => {
                    const now = new Date();
                    const exp = new Date(subscription.expiresAt);
                    const start = new Date(subscription.startedAt);
                    const totalDays =
                      Math.round(
                        (exp.getTime() - start.getTime()) / 86_400_000,
                      ) || 30;
                    const daysLeft = Math.ceil(
                      Math.max(0, exp.getTime() - now.getTime()) /
                        86_400_000,
                    );
                    const creditCents = Math.round(
                      (daysLeft / totalDays) *
                        Math.round(
                          (subscription.plan.price ?? 0) * 100,
                        ),
                    );
                    return Math.max(
                      0,
                      Math.round(plan.price * 100) - creditCents,
                    );
                  })()
                : undefined;
            return (
              <PlanCard
                key={plan.id}
                id={plan.serverPlanId}
                name={plan.name}
                price={plan.price}
                features={plan.features}
                isPopular={plan.isPopular}
                targetAudience={plan.targetAudience}
                hasPrioritySupport={plan.hasPrioritySupport}
                hasAdvancedAnalytics={plan.hasAdvancedAnalytics}
                isCurrent={isCurrent}
                isProcessing={processingPlanId === plan.serverPlanId}
                onSelect={handleSelectPlan}
                changeType={changeType}
                amountDueCents={amountDueCents}
                creditDays={creditDays}
              />
            );
          })}
        </Animated.View>

        {/* Moyen de paiement */}
        <Animated.View
          entering={FadeInDown.delay(350).duration(400)}
          style={styles.section}
        >
          <View style={styles.sectionHeader}>
            <CreditCard size={16} color={colors.accent} />
            <Text style={styles.sectionTitle}>Paiement</Text>
          </View>
          <View style={styles.paymentCard}>
            {defaultMethod ? (
              <View style={styles.paymentRow}>
                <View style={styles.paymentIcon}>
                  <CreditCard size={16} color={colors.accent} />
                </View>
                <View style={styles.paymentInfo}>
                  <Text style={styles.cardNumber}>
                    {defaultMethod.last4
                      ? `\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 ${defaultMethod.last4}`
                      : defaultMethod.type}
                  </Text>
                  {defaultMethod.expiryDate && (
                    <Text style={styles.cardExpiry}>
                      Expire {defaultMethod.expiryDate}
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.changeButton}
                  onPress={() => router.push("/parent/profile/checkout")}
                >
                  <Text style={styles.changeButtonText}>Modifier</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.addPaymentRow}
                onPress={() => router.push("/parent/profile/checkout")}
              >
                <CreditCard size={18} color={colors.textMuted} />
                <Text style={styles.addPaymentText}>
                  Ajouter un moyen de paiement
                </Text>
                <ChevronRight size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>

        {/* Historique de paiements */}
        {subscriptionOrders.length > 0 && (
          <Animated.View
            entering={FadeInDown.delay(400).duration(400)}
            style={styles.section}
          >
            <View style={styles.sectionHeader}>
              <Download size={16} color={colors.accent} />
              <Text style={styles.sectionTitle}>Historique</Text>
            </View>
            <View style={styles.invoicesCard}>
              {subscriptionOrders.map((order, index) => {
                const orderColors = statusColor(order.status);
                return (
                  <View key={order.id}>
                    <View style={styles.invoiceRow}>
                      <View>
                        <Text style={styles.invoiceDate}>
                          {formatDate(order.createdAt)}
                        </Text>
                        <Text style={styles.invoiceDescription}>
                          {order.items[0]?.description ?? "Abonnement"}
                        </Text>
                      </View>
                      <View style={styles.invoiceRight}>
                        <Text style={styles.invoiceAmount}>
                          {formatAmount(order.amount)}
                        </Text>
                        <View
                          style={[
                            styles.invoiceStatusBadge,
                            { backgroundColor: orderColors.bg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.invoiceStatusText,
                              { color: orderColors.text },
                            ]}
                          >
                            {statusLabel(order.status)}
                          </Text>
                        </View>
                      </View>
                    </View>
                    {index < subscriptionOrders.length - 1 && (
                      <View style={styles.divider} />
                    )}
                  </View>
                );
              })}
            </View>
          </Animated.View>
        )}

        {/* Annulation */}
        {subscription && subscription.status === "ACTIVE" && (
          <View style={styles.cancelSection}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancelSubscription}
              disabled={cancelSubscription.isPending}
            >
              {cancelSubscription.isPending ? (
                <ActivityIndicator size="small" color="#EF4444" />
              ) : (
                <Text style={styles.cancelButtonText}>
                  Annuler l&apos;abonnement
                </Text>
              )}
            </TouchableOpacity>
            <Text style={styles.cancelNote}>
              Vous gardez l&apos;accès jusqu&apos;à la fin de la période
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Change Confirmation BottomSheet */}
      <BottomSheet
        visible={confirmVisible}
        onClose={() => setConfirmVisible(false)}
        title={
          preview?.isUpgrade
            ? "Passer à une offre supérieure"
            : "Rétrograder votre offre"
        }
        subtitle={
          preview
            ? `${preview.currentPlanName} → ${preview.targetPlanName}`
            : undefined
        }
        footer={
          preview ? (
            <>
              <TouchableOpacity
                style={[styles.bottomSheetBtn, styles.bottomSheetBtnPrimary]}
                onPress={() =>
                  pendingPlanId && confirmAndPay(pendingPlanId)
                }
              >
                <Text style={styles.bottomSheetBtnTextPrimary}>
                  {preview.isDowngrade
                    ? "Confirmer la rétrogradation"
                    : preview.amountDueCents === 0
                      ? "Confirmer (gratuit)"
                      : `Payer ${(preview.amountDueCents / 100).toFixed(2)} €`}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.bottomSheetBtn}
                onPress={() => setConfirmVisible(false)}
              >
                <Text style={styles.bottomSheetBtnText}>Annuler</Text>
              </TouchableOpacity>
            </>
          ) : undefined
        }
      >
        {previewLoading || !preview ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <View>
            <View style={styles.prorateBox}>
              <View style={styles.prorateRow}>
                <Calendar size={14} color={colors.textSecondary} />
                <Text style={styles.prorateLabel}>
                  Jours restants sur votre plan actuel
                </Text>
                <Text style={styles.prorateValue}>
                  {preview.daysRemaining} j
                </Text>
              </View>
              <View style={styles.prorateRow}>
                <CreditCard size={14} color={colors.textSecondary} />
                <Text style={styles.prorateLabel}>Crédit disponible</Text>
                <Text style={styles.prorateValue}>
                  {(preview.creditCents / 100).toFixed(2)} €
                </Text>
              </View>
              <View style={[styles.prorateRow, styles.prorateTotal]}>
                {preview.isUpgrade ? (
                  <>
                    <TrendingUp size={14} color={colors.primary} />
                    <Text
                      style={[
                        styles.prorateLabel,
                        styles.prorateTotalLabel,
                      ]}
                    >
                      À payer aujourd&apos;hui
                    </Text>
                    <Text
                      style={[
                        styles.prorateValue,
                        styles.prorateTotalValue,
                      ]}
                    >
                      {(preview.amountDueCents / 100).toFixed(2)} €
                    </Text>
                  </>
                ) : (
                  <>
                    <Calendar size={14} color={COLORS.success} />
                    <Text
                      style={[
                        styles.prorateLabel,
                        styles.prorateTotalLabel,
                      ]}
                    >
                      Jours offerts sur la nouvelle offre
                    </Text>
                    <Text
                      style={[
                        styles.prorateValue,
                        { color: COLORS.success },
                      ]}
                    >
                      +
                      {Math.round(
                        (preview.creditCents /
                          Math.round(preview.targetPlanPrice * 100)) *
                          30,
                      )}{" "}
                      j
                    </Text>
                  </>
                )}
              </View>
            </View>

            {preview.gainedFeatures.length > 0 && (
              <View style={styles.featureDeltaSection}>
                <Text style={styles.featureDeltaTitle}>
                  {preview.isUpgrade ? "Vous gagnez" : "Vous conservez"}
                </Text>
                {preview.gainedFeatures.map((f) => (
                  <View key={f} style={styles.featureDeltaRow}>
                    <Plus size={12} color={COLORS.success} />
                    <Text
                      style={[
                        styles.featureDeltaText,
                        { color: COLORS.success },
                      ]}
                    >
                      {f}
                    </Text>
                  </View>
                ))}
              </View>
            )}
            {preview.lostFeatures.length > 0 && (
              <View style={styles.featureDeltaSection}>
                <Text
                  style={[
                    styles.featureDeltaTitle,
                    { color: COLORS.error.DEFAULT },
                  ]}
                >
                  Vous perdez
                </Text>
                {preview.lostFeatures.map((f) => (
                  <View key={f} style={styles.featureDeltaRow}>
                    <Minus size={12} color={COLORS.error.DEFAULT} />
                    <Text
                      style={[
                        styles.featureDeltaText,
                        { color: COLORS.error.DEFAULT },
                      ]}
                    >
                      {f}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <Text style={styles.resourceRetentionNote}>
              Les ressources que vous avez achetées restent accessibles.
            </Text>
          </View>
        )}
      </BottomSheet>

      {feedback && (
        <FeedbackModal
          visible={feedback.visible}
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          primaryLabel={feedback.primaryLabel}
          onPrimaryPress={feedback.onPrimaryPress}
          onDismiss={closeFeedback}
        />
      )}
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
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 16,
      zIndex: 1,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
    },
    headerRight: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
    },
    scrollContent: {
      paddingHorizontal: 20,
      paddingBottom: 40,
      zIndex: 1,
    },
    currentPlanCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 20,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    currentPlanHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 10,
      flexWrap: "wrap",
    },
    currentPlanIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
    },
    currentPlanName: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.textPrimary,
      flex: 1,
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    statusText: {
      fontSize: 11,
      fontWeight: "600",
    },
    currentPlanPrice: {
      fontFamily: FONTS.fredoka,
      fontSize: 28,
      color: colors.textPrimary,
      marginBottom: 12,
    },
    currentPlanStats: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flexWrap: "wrap",
    },
    currentPlanStat: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    currentPlanStatText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    statDivider: {
      width: 1,
      height: 12,
      backgroundColor: colors.border,
    },
    noPlanCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 24,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      alignItems: "center",
      gap: 8,
    },
    noPlanTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginTop: 8,
    },
    noPlanText: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 18,
    },
    section: {
      marginBottom: 24,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 4,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    sectionSubtitle: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 16,
    },
    // PlanCard styles
    planCardContainer: {
      backgroundColor: colors.surface,
      borderRadius: RADIUS.xl,
      marginBottom: SPACING.lg,
      overflow: "visible",
      borderWidth: 1,
      borderColor: colors.border,
      ...SHADOWS.md,
    },
    planCardPopular: {
      borderWidth: 0,
      backgroundColor: colors.surface,
      ...SHADOWS.xl,
      borderColor: colors.primary,
    },
    planCardCurrent: {
      borderWidth: 2,
      borderColor: colors.divider,
    },
    popularBadgeContainer: {
      position: "absolute",
      top: -14,
      left: 0,
      right: 0,
      alignItems: "center",
      zIndex: 10,
    },
    popularBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.primary,
      paddingHorizontal: SPACING.md + 4,
      paddingVertical: SPACING.xs + 2,
      borderRadius: RADIUS.full,
      gap: SPACING.xs,
      ...SHADOWS.md,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.4,
      shadowRadius: 6,
    },
    popularBadgeText: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      fontWeight: "700",
      color: "white",
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    currentBadge: {
      position: "absolute",
      top: SPACING.md,
      right: SPACING.md,
      zIndex: 10,
      backgroundColor: colors.accent,
      paddingHorizontal: SPACING.sm + 2,
      paddingVertical: SPACING.xs,
      borderRadius: RADIUS.sm,
    },
    currentBadgeText: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      fontWeight: "700",
      color: "white",
    },
    planCardContent: {
      padding: SPACING.lg,
    },
    planHeader: {
      marginBottom: SPACING.md,
    },
    planName: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: SPACING.xs,
    },
    planNamePopular: {
      color: colors.primary,
    },
    targetAudienceContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.primary[50],
      paddingHorizontal: SPACING.sm + 2,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
      alignSelf: "flex-start",
      gap: SPACING.xs,
      marginTop: SPACING.xs,
    },
    targetAudienceText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.primary,
      fontWeight: "600",
    },
    pricingSection: {
      marginBottom: SPACING.lg,
      paddingBottom: SPACING.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    priceRow: {
      flexDirection: "row",
      alignItems: "flex-start",
    },
    currency: {
      fontFamily: FONTS.fredoka,
      fontSize: 28,
      fontWeight: "700",
      color: colors.textSecondary,
      marginTop: 6,
    },
    price: {
      fontFamily: FONTS.fredoka,
      fontSize: 52,
      fontWeight: "700",
      color: colors.textPrimary,
      lineHeight: 56,
      marginHorizontal: 2,
    },
    pricePopular: {
      color: colors.primary,
    },
    period: {
      fontFamily: FONTS.secondary,
      fontSize: 16,
      color: colors.textSecondary,
      alignSelf: "flex-end",
      marginBottom: 12,
    },
    featuresSection: {
      marginBottom: SPACING.md,
    },
    badgesSection: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: SPACING.xs,
      marginBottom: SPACING.md,
    },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.primary[50],
      paddingHorizontal: SPACING.sm,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
      gap: 4,
    },
    badgeText: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.primary,
      fontWeight: "600",
    },
    featureRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: SPACING.sm + 2,
    },
    checkIcon: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: COLORS.primary[100],
      justifyContent: "center",
      alignItems: "center",
      marginRight: SPACING.sm,
      marginTop: 1,
    },
    checkIconPopular: {
      backgroundColor: colors.primary,
    },
    featureText: {
      flex: 1,
      fontFamily: FONTS.secondary,
      fontSize: 15,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    selectButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: SPACING.md + 2,
      paddingHorizontal: SPACING.lg,
      borderRadius: RADIUS.lg,
      backgroundColor: colors.surfaceTertiary,
      gap: SPACING.sm,
      ...SHADOWS.sm,
    },
    selectButtonPopular: {
      backgroundColor: colors.primary,
      paddingVertical: SPACING.md + 4,
      borderRadius: RADIUS.lg,
      ...SHADOWS.md,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
    },
    selectButtonCurrent: {
      backgroundColor: colors.surfaceTertiary,
    },
    selectButtonProcessing: {
      backgroundColor: COLORS.primary[400],
    },
    selectButtonText: {
      fontFamily: FONTS.secondary,
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    selectButtonTextPopular: {
      color: "white",
    },
    selectButtonTextCurrent: {
      color: colors.textMuted,
    },
    changePreviewBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: COLORS.primary[50],
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
      marginBottom: 10,
    },
    changePreviewDowngrade: {
      backgroundColor: COLORS.warning + "15",
    },
    changePreviewText: {
      flex: 1,
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.primary,
      fontWeight: "500",
    },
    changePreviewDowngradeText: {
      color: COLORS.warning,
    },
    // Payment section
    paymentCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    paymentRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    addPaymentRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    addPaymentText: {
      flex: 1,
      fontSize: 14,
      color: colors.textMuted,
    },
    paymentIcon: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    paymentInfo: {
      flex: 1,
    },
    cardNumber: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    cardExpiry: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    changeButton: {
      backgroundColor: colors.surface,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    changeButtonText: {
      fontSize: 12,
      color: colors.accent,
      fontWeight: "600",
    },
    // Invoice history
    invoicesCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    invoiceRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
    },
    invoiceDate: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    invoiceDescription: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    invoiceRight: {
      alignItems: "flex-end",
      gap: 4,
    },
    invoiceAmount: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    invoiceStatusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    invoiceStatusText: {
      fontSize: 11,
      fontWeight: "600",
    },
    divider: {
      height: 1,
      backgroundColor: colors.surfaceTertiary,
      marginVertical: 4,
    },
    // Cancel section
    cancelSection: {
      marginBottom: 20,
      alignItems: "center",
    },
    cancelButton: {
      backgroundColor: "#FEF2F2",
      borderRadius: 30,
      padding: 14,
      paddingHorizontal: 24,
      marginBottom: 8,
      minWidth: 200,
      alignItems: "center",
    },
    cancelButtonText: {
      fontSize: 14,
      fontWeight: "600",
      color: "#EF4444",
    },
    cancelNote: {
      fontSize: 12,
      color: colors.textMuted,
      textAlign: "center",
    },
    // BottomSheet styles
    prorateBox: {
      width: "100%",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
      padding: 12,
      gap: 8,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    prorateRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    prorateLabel: {
      flex: 1,
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textSecondary,
    },
    prorateValue: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    prorateTotal: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 8,
      marginTop: 4,
    },
    prorateTotalLabel: {
      color: colors.textPrimary,
      fontWeight: "600",
    },
    prorateTotalValue: {
      color: colors.primary,
      fontSize: 15,
      fontWeight: "700",
    },
    featureDeltaSection: {
      width: "100%",
      marginBottom: 10,
    },
    featureDeltaTitle: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
      marginBottom: 4,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    featureDeltaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 3,
    },
    featureDeltaText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
    },
    resourceRetentionNote: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.textMuted,
      textAlign: "center",
      fontStyle: "italic",
      marginBottom: 16,
    },
    bottomSheetBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    bottomSheetBtnPrimary: {
      backgroundColor: colors.primary,
    },
    bottomSheetBtnText: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    bottomSheetBtnTextPrimary: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: "white",
    },
  });
