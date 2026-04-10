import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  CreditCard,
  Calendar,
  BookOpen,
  Euro,
  ShoppingBag,
} from "lucide-react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { FONTS } from "@/config/fonts";
import { useParentOrders } from "@/hooks/api/payments";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

const TYPE_CONFIG: Record<
  string,
  { label: string; color: string; icon: typeof CreditCard }
> = {
  SUBSCRIPTION: { label: "Abonnement", color: "#8B5CF6", icon: CreditCard },
  SESSION: { label: "Séance", color: "#3B82F6", icon: Calendar },
  RESOURCE: { label: "Ressource", color: "#10B981", icon: BookOpen },
};

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  PAID: { label: "Payé", color: "#10B981", bg: "#10B98115" },
  PENDING: { label: "En attente", color: "#F59E0B", bg: "#F59E0B15" },
  FAILED: { label: "Échoué", color: "#EF4444", bg: "#EF444415" },
  REFUNDED: { label: "Remboursé", color: "#64748B", bg: "#64748B15" },
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function normalizeCurrency(currency?: string): string {
  const code = (currency ?? "CAD").toUpperCase();
  return code.length === 3 ? code : "CAD";
}

function formatAmount(cents: number, currency?: string): string {
  const amount = Number(cents ?? 0) / 100;
  const code = normalizeCurrency(currency);
  try {
    return new Intl.NumberFormat("fr-CA", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${code}`;
  }
}

export default function ParentPaymentsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { data: ordersData = [], isLoading } = useParentOrders();
  const orders = useMemo(
    () => (Array.isArray(ordersData) ? ordersData : []),
    [ordersData],
  );

  const sortedOrders = useMemo(
    () =>
      [...orders].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [orders],
  );

  const totalSpentCents = useMemo(
    () =>
      orders
        .filter((o: any) => o.status === "PAID")
        .reduce((sum: number, o: any) => sum + Number(o.amount ?? 0), 0),
    [orders],
  );

  const thisMonthSpentCents = useMemo(() => {
    const now = new Date();
    return orders
      .filter((o: any) => {
        if (o.status !== "PAID") return false;
        const d = new Date(o.createdAt);
        return (
          d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear()
        );
      })
      .reduce((sum: number, o: any) => sum + Number(o.amount ?? 0), 0);
  }, [orders]);

  const summaryCurrency = useMemo(
    () => normalizeCurrency(orders.find((o: any) => o?.currency)?.currency),
    [orders],
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.purpleBlob} />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Paiements</Text>
        <View style={styles.headerRight}>
          <Euro size={16} color={colors.accent} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Summary */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Ce mois</Text>
                <Text style={styles.summaryValue}>
                  {formatAmount(thisMonthSpentCents, summaryCurrency)}
                </Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Total</Text>
                <Text style={styles.summaryValue}>
                  {formatAmount(totalSpentCents, summaryCurrency)}
                </Text>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Orders List */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <ShoppingBag size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Historique</Text>
              </View>
              <Text style={styles.orderCount}>{sortedOrders.length}</Text>
            </View>

            {isLoading ? (
              <Text style={styles.emptyText}>Chargement...</Text>
            ) : sortedOrders.length === 0 ? (
              <View style={styles.emptyState}>
                <ShoppingBag size={40} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Aucun paiement</Text>
                <Text style={styles.emptyText}>
                  Vos paiements apparaîtront ici
                </Text>
              </View>
            ) : (
              sortedOrders.map((order: any, index: number) => {
                const typeConf =
                  TYPE_CONFIG[order.type] || TYPE_CONFIG.RESOURCE;
                const statusConf =
                  STATUS_CONFIG[order.status] || STATUS_CONFIG.PENDING;
                const TypeIcon = typeConf.icon;
                const description =
                  order.items?.[0]?.description || typeConf.label;

                return (
                  <Animated.View
                    key={order.id}
                    entering={FadeInDown.delay(250 + index * 40).duration(300)}
                  >
                    <View style={styles.orderRow}>
                      <View
                        style={[
                          styles.orderIcon,
                          { backgroundColor: typeConf.color + "15" },
                        ]}
                      >
                        <TypeIcon size={16} color={typeConf.color} />
                      </View>
                      <View style={styles.orderInfo}>
                        <Text style={styles.orderDescription} numberOfLines={1}>
                          {description}
                        </Text>
                        <View style={styles.orderMeta}>
                          <Text style={styles.orderDate}>
                            {formatDate(order.createdAt)}
                          </Text>
                          <View
                            style={[
                              styles.typeBadge,
                              { backgroundColor: typeConf.color + "15" },
                            ]}
                          >
                            <Text
                              style={[
                                styles.typeBadgeText,
                                { color: typeConf.color },
                              ]}
                            >
                              {typeConf.label}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <View style={styles.orderRight}>
                        <Text style={styles.orderAmount}>
                          {formatAmount(order.amount, order.currency)}
                        </Text>
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: statusConf.bg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: statusConf.color },
                            ]}
                          >
                            {statusConf.label}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </Animated.View>
                );
              })
            )}
          </View>
        </Animated.View>
      </ScrollView>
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

    // Summary
    summaryCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 20,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    summaryRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    summaryItem: {
      flex: 1,
      alignItems: "center",
    },
    summaryDivider: {
      width: 1,
      height: 36,
      backgroundColor: colors.surfaceTertiary,
    },
    summaryLabel: {
      fontSize: 12,
      color: colors.textMuted,
      marginBottom: 4,
    },
    summaryValue: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
    },

    // Sections
    section: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    sectionTitleContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    orderCount: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
      backgroundColor: colors.surfaceTertiary,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
    },

    // Order rows
    orderRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    orderIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    orderInfo: {
      flex: 1,
    },
    orderDescription: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.textPrimary,
      marginBottom: 4,
    },
    orderMeta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    orderDate: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    typeBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    typeBadgeText: {
      fontSize: 10,
      fontWeight: "600",
    },
    orderRight: {
      alignItems: "flex-end",
      gap: 4,
    },
    orderAmount: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    statusBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    statusBadgeText: {
      fontSize: 10,
      fontWeight: "600",
    },

    // Empty
    emptyState: {
      alignItems: "center",
      paddingVertical: 32,
      gap: 8,
    },
    emptyTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
    },
    emptyText: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: "center",
    },
  });
