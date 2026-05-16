import React, { useState, useMemo, useCallback, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Pressable,
  Share,
  Linking,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Download,
  Filter,
  ArrowLeft,
  Share2,
  CheckCircle2,
  BookOpen,
  ChevronDown,
  ChevronRight,
  X,
  LayoutGrid,
  FolderHeart,
  Shield,
  CreditCard,
  Lock,
  Info,
  BookmarkPlus,
  BookmarkCheck,
  Globe,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";

import { THEME } from "@/config/theme";
import {
  resourcesApi,
  useResources,
  useTrackResourceDownload,
  useAddToLibrary,
  resourceKeys,
} from "@/hooks/api/resources";
import { useQueryClient } from "@tanstack/react-query";
import { usePayment } from "@/hooks/usePayment";
import {
  useCurrentSubscription,
  useSubscriptionPlans,
} from "@/hooks/api/subscriptions";
import { COLORS as THEME_COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { RADIUS } from "@/constants/tokens";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { Avatar } from "@/components/ui/Avatar";
import {
  WebViewViewer,
  PdfViewer,
  VideoViewer,
} from "@/components/resource-viewers";

type ResourceType = "all" | "PDF" | "Video" | "Exercice" | "Interactive";
type PriceFilter = "all" | "free" | "paid";

interface Resource {
  id: string;
  title: string;
  subject: string;
  grade?: string | null;
  type: "PDF" | "Video" | "Exercice" | "Interactive";
  downloads: string;
  color: string;
  content: string;
  summary: string[];
  url?: string;
  isPaid: boolean;
  price: number | null;
  hasEntitlement: boolean;
  uploader?: { id: string; email: string; name?: string } | null;
  isSystemResource?: boolean;
  serverType?: string;
}

export default function LibraryScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const qc = useQueryClient();
  const {
    data: apiResources = [],
    isLoading,
    isRefetching,
    refetch,
  } = useResources();
  const trackDownloadMutation = useTrackResourceDownload();
  const addToLibraryMutation = useAddToLibrary();
  const { payForResource } = usePayment();
  const { data: currentSubscription } = useCurrentSubscription();
  const { data: plans = [] } = useSubscriptionPlans();

  const [upgradeModalVisible, setUpgradeModalVisible] = useState(false);
  const [upgradeModalPlanName, setUpgradeModalPlanName] = useState<
    string | null
  >(null);

  const [feedbackModal, setFeedbackModal] = useState<{
    visible: boolean;
    type: "error" | "success" | "info" | "purchase";
    title: string;
    message: string;
    priceLabel?: string;
    onConfirm?: () => void;
  }>({
    visible: false,
    type: "info",
    title: "",
    message: "",
  });

  const showFeedback = useCallback(
    (
      type: "error" | "success" | "info" | "purchase",
      title: string,
      message: string,
      opts?: { priceLabel?: string; onConfirm?: () => void },
    ) => {
      setFeedbackModal({
        visible: true,
        type,
        title,
        message,
        priceLabel: opts?.priceLabel,
        onConfirm: opts?.onConfirm,
      });
    },
    [],
  );

  const extractErrorMessage = useCallback((error: unknown): string => {
    if (error instanceof Error && error.message.trim().length > 0) {
      return error.message;
    }
    return "Une erreur est survenue. Veuillez réessayer.";
  }, []);

  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<"browse" | "owned">("browse");

  useEffect(() => {
    if (tab === "owned") {
      setActiveTab("owned");
    }
  }, [tab]);
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedResource, setSelectedResource] = useState<Resource | null>(
    null,
  );
  const [isViewerVisible, setIsViewerVisible] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [activeViewer, setActiveViewer] = useState<{
    type: "webview" | "pdf" | "video";
    resourceId: string;
    resourceTitle: string;
  } | null>(null);
  const [selectedType, setSelectedType] = useState<ResourceType>("all");
  const [selectedPrice, setSelectedPrice] = useState<PriceFilter>("all");

  const subjects = useMemo(() => {
    const uniqueSubjects = new Set(
      apiResources.map((r) => r.subject).filter(Boolean),
    );
    return ["all", ...Array.from(uniqueSubjects)];
  }, [apiResources]);

  const serverResources = useMemo<Resource[]>(
    () =>
      apiResources
        .map((resource) => ({
          id: resource.id,
          title: resource.title,
          subject: resource.subject,
          grade: resource.grade,
          type:
            resource.type === "interactive"
              ? ("Interactive" as const)
              : resource.type === "video"
                ? ("Video" as const)
                : resource.type === "audio"
                  ? ("Exercice" as const)
                  : ("PDF" as const),
          downloads: resource.downloads?.toString() ?? "0",
          color: resource.type === "interactive" ? "#00838F" : "#6366F1",
          summary: resource.description
            ? [resource.description]
            : ["Ressource pédagogique disponible"],
          content:
            resource.description ??
            "Ouvrez ou téléchargez ce document pour consulter son contenu.",
          url: resourcesApi.getSecureDownloadUrl(resource.id),
          isPaid: resource.uploader ? false : (resource.isPaid ?? false),
          price: resource.uploader ? null : (resource.price ?? null),
          hasEntitlement: resource.hasEntitlement === true,
          uploader: resource.uploader,
          isSystemResource: !resource.uploader,
          serverType: resource.type,
        }))
        .filter((resource) => Boolean(resource.url)),
    [apiResources],
  );

  const ownedResources = useMemo(
    () => serverResources.filter((res) => res.hasEntitlement),
    [serverResources],
  );

  const promptUpgrade = useCallback(() => {
    const nextPlan = plans.find(
      (p) =>
        p.isActive &&
        p.includesPaidResources &&
        p.id !== currentSubscription?.planId,
    );
    setUpgradeModalPlanName(nextPlan?.name ?? null);
    setUpgradeModalVisible(true);
  }, [plans, currentSubscription]);

  const openInAppViewer = useCallback((resource: Resource) => {
    const st = resource.serverType;
    if (st === "interactive") {
      setActiveViewer({
        type: "webview",
        resourceId: resource.id,
        resourceTitle: resource.title,
      });
    } else if (st === "document") {
      setActiveViewer({
        type: "pdf",
        resourceId: resource.id,
        resourceTitle: resource.title,
      });
    } else if (st === "video") {
      setActiveViewer({
        type: "video",
        resourceId: resource.id,
        resourceTitle: resource.title,
      });
    } else {
      // Fallback for audio/image/other — open externally
      Linking.openURL(resourcesApi.getSecureDownloadUrl(resource.id));
    }
  }, []);

  const getResourceState = useCallback(
    (resource: Resource) => {
      const isEntitled = resource.hasEntitlement;
      const plan = currentSubscription?.plan;
      const planActive = currentSubscription?.status === "ACTIVE";

      if (isEntitled) {
        return {
          canOpen: true,
          needsAddToLibrary: false,
          needsPurchase: false,
          blockedByPlan: false,
          lockLabel: null as string | null,
        };
      }

      if (!resource.isPaid) {
        const canAddToLibrary =
          !!plan && planActive && plan.includesFreeResources;
        return {
          canOpen: false,
          needsAddToLibrary: true,
          needsPurchase: false,
          blockedByPlan: !canAddToLibrary,
          lockLabel: canAddToLibrary ? "Ajout requis" : "Abonnement requis",
        };
      }

      const canPurchase = !!plan && planActive && plan.includesPaidResources;
      return {
        canOpen: false,
        needsAddToLibrary: false,
        needsPurchase: true,
        blockedByPlan: !canPurchase,
        lockLabel: canPurchase ? "Achat requis" : "Abonnement requis",
      };
    },
    [currentSubscription],
  );

  const handlePurchase = useCallback(
    async (resource: Resource) => {
      const priceLabel = resource.price
        ? `${(resource.price / 100).toFixed(2)} €`
        : "Payant";
      showFeedback(
        "purchase",
        "Ressource payante",
        `Cette ressource coûte ${priceLabel}. Souhaitez-vous l'acheter?`,
        {
          priceLabel,
          onConfirm: async () => {
            setFeedbackModal((prev) => ({ ...prev, visible: false }));
            const { success, error } = await payForResource(resource.id);
            if (success) {
              await qc.invalidateQueries({ queryKey: resourceKeys.lists() });
              showFeedback(
                "success",
                "Achat réussi !",
                "La ressource est maintenant accessible.",
                { onConfirm: () => setIsViewerVisible(false) },
              );
            } else {
              showFeedback(
                "error",
                "Échec du paiement",
                error && error !== "PROCESSING"
                  ? error
                  : "Le paiement n'a pas pu être traité. Vérifiez votre abonnement et réessayez.",
              );
            }
          },
        },
      );
    },
    [payForResource, showFeedback, qc],
  );

  const filteredResources = useMemo(() => {
    const source = activeTab === "owned" ? ownedResources : serverResources;
    return source.filter((res) => {
      const matchesSubject =
        selectedSubject === "all" || res.subject === selectedSubject;
      const matchesType =
        selectedType === "all" ||
        res.type.toLowerCase() === selectedType.toLowerCase();
      const matchesPrice =
        selectedPrice === "all" ||
        (selectedPrice === "free" && !res.isPaid) ||
        (selectedPrice === "paid" && res.isPaid);

      return matchesSubject && matchesType && matchesPrice;
    });
  }, [
    activeTab,
    selectedSubject,
    selectedType,
    selectedPrice,
    serverResources,
    ownedResources,
  ]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedType !== "all") count++;
    if (selectedPrice !== "all") count++;
    if (selectedSubject !== "all") count++;
    return count;
  }, [selectedType, selectedPrice, selectedSubject]);

  const clearFilters = useCallback(() => {
    setSelectedSubject("all");
    setSelectedType("all");
    setSelectedPrice("all");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  const renderFilterPanel = () => (
    <Modal visible={showFilters} animationType="slide" transparent>
      <View style={styles.filterOverlay}>
        <View style={styles.filterPanel}>
          <View style={styles.filterPanelHeader}>
            <Text style={styles.filterPanelTitle}>Filtres</Text>
            <TouchableOpacity onPress={() => setShowFilters(false)}>
              <X size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.filterPanelContent}>
            <View style={styles.filterSection}>
              <Text style={styles.filterSectionTitle}>Type</Text>
              <View style={styles.filterChips}>
                {(
                  [
                    "all",
                    "PDF",
                    "Video",
                    "Exercice",
                    "Interactive",
                  ] as ResourceType[]
                ).map((type) => (
                  <HapticPressable
                    key={type}
                    style={[
                      styles.filterChip,
                      selectedType === type && styles.filterChipActive,
                    ]}
                    onPress={() => setSelectedType(type)}
                    hapticType="selection"
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selectedType === type && styles.filterChipTextActive,
                      ]}
                    >
                      {type === "all" ? "Tous" : type}
                    </Text>
                  </HapticPressable>
                ))}
              </View>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterSectionTitle}>Prix</Text>
              <View style={styles.filterChips}>
                {(["all", "free", "paid"] as PriceFilter[]).map((price) => (
                  <HapticPressable
                    key={price}
                    style={[
                      styles.filterChip,
                      selectedPrice === price && styles.filterChipActive,
                    ]}
                    onPress={() => setSelectedPrice(price)}
                    hapticType="selection"
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selectedPrice === price && styles.filterChipTextActive,
                      ]}
                    >
                      {price === "all"
                        ? "Tous"
                        : price === "free"
                          ? "Gratuit"
                          : "Payant"}
                    </Text>
                  </HapticPressable>
                ))}
              </View>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterSectionTitle}>Matière</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.subjectScroll}
              >
                <View style={styles.filterChips}>
                  {subjects.map((subject) => (
                    <HapticPressable
                      key={subject}
                      style={[
                        styles.filterChip,
                        selectedSubject === subject && styles.filterChipActive,
                      ]}
                      onPress={() => setSelectedSubject(subject)}
                      hapticType="selection"
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          selectedSubject === subject &&
                            styles.filterChipTextActive,
                        ]}
                      >
                        {subject === "all" ? "Toutes" : subject}
                      </Text>
                    </HapticPressable>
                  ))}
                </View>
              </ScrollView>
            </View>
          </ScrollView>

          <View style={styles.filterPanelFooter}>
            <TouchableOpacity
              style={styles.clearFiltersBtn}
              onPress={clearFilters}
            >
              <Text style={styles.clearFiltersText}>Réinitialiser</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.applyFiltersBtn}
              onPress={() => setShowFilters(false)}
            >
              <Text style={styles.applyFiltersText}>
                Appliquer ({filteredResources.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  const renderResourceCard = ({ item }: { item: Resource }) => {
    const tutorName = item.uploader?.name || item.uploader?.email || null;
    const isSystem = item.isSystemResource;
    const resourceState = getResourceState(item);
    const stateLabel = item.hasEntitlement
      ? "Disponible"
      : resourceState.blockedByPlan
        ? "Abonnement requis"
        : resourceState.needsPurchase
          ? "Achat requis"
          : "Ajout requis";
    const actionLabel = item.hasEntitlement
      ? "Voir les détails"
      : resourceState.blockedByPlan
        ? "Voir les offres"
        : resourceState.needsPurchase
          ? "Acheter la ressource"
          : "Ajouter à la bibliothèque";

    return (
      <HapticPressable
        onPress={() => {
          setSelectedResource(item);
          setIsViewerVisible(true);
        }}
        hapticType="light"
        scale={0.98}
        style={styles.card}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardBadges}>
            <View
              style={[styles.typeBadge, { backgroundColor: item.color + "20" }]}
            >
              <Text style={[styles.typeBadgeText, { color: item.color }]}>
                {item.type}
              </Text>
            </View>
            {isSystem && (
              <View style={styles.systemBadge}>
                <Shield size={10} color={colors.success} />
                <Text style={styles.systemBadgeText}>Système</Text>
              </View>
            )}
          </View>
          <View style={styles.cardPrice}>
            {item.isPaid ? (
              <View style={styles.paidBadge}>
                <CreditCard size={12} color={colors.primary} />
                <Text style={styles.paidBadgeText}>
                  {(item.price! / 100).toFixed(2)} €
                </Text>
              </View>
            ) : (
              <View style={styles.freeBadge}>
                <Text style={styles.freeBadgeText}>Gratuit</Text>
              </View>
            )}
          </View>
        </View>

        <Text style={styles.cardTitle} numberOfLines={2}>
          {item.title}
        </Text>

        <View style={styles.cardMeta}>
          <Text style={styles.cardSubject} numberOfLines={1}>
            {item.subject}
          </Text>
          {!!item.grade && (
            <>
              <Text style={styles.cardDot}>•</Text>
              <Text style={styles.cardLevel} numberOfLines={1}>
                {item.grade}
              </Text>
            </>
          )}
        </View>

        <Text style={styles.cardSummary} numberOfLines={2}>
          {item.summary[0] ?? "Ressource pédagogique disponible"}
        </Text>

        <View style={styles.cardStateRow}>
          <View
            style={[
              styles.cardStateBadge,
              item.hasEntitlement
                ? styles.cardStateBadgeOwned
                : resourceState.blockedByPlan
                  ? styles.cardStateBadgeBlocked
                  : styles.cardStateBadgePending,
            ]}
          >
            <Text style={styles.cardStateBadgeText}>{stateLabel}</Text>
          </View>
          <View style={styles.cardActionHint}>
            <Text style={styles.cardActionHintText}>{actionLabel}</Text>
            <ChevronRight size={14} color={colors.primary} />
          </View>
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.cardStats}>
            <View style={styles.statItem}>
              <Download size={12} color={colors.textSecondary} />
              <Text style={styles.statText}>{item.downloads}</Text>
            </View>
          </View>

          <View style={styles.cardTutor}>
            {tutorName ? (
              <>
                <Avatar
                  name={tutorName}
                  size="sm"
                  source={
                    item.uploader?.email
                      ? `https://api.dicebear.com/7.x/initials/svg?seed=${item.uploader.email}`
                      : undefined
                  }
                />
                <Text style={styles.tutorName} numberOfLines={1}>
                  {tutorName}
                </Text>
              </>
            ) : (
              <View style={styles.systemIcon}>
                <Shield size={14} color={colors.success} />
              </View>
            )}
          </View>
        </View>

        {!item.hasEntitlement && (
          <View style={styles.lockedOverlay}>
            <Lock size={20} color="white" />
            <Text style={styles.lockedText}>
              {resourceState.lockLabel ??
                (item.price
                  ? `${(item.price / 100).toFixed(2)} €`
                  : "Accès limité")}
            </Text>
          </View>
        )}
        {item.hasEntitlement && activeTab === "browse" && (
          <View
            style={{
              position: "absolute",
              top: 8,
              right: 8,
              backgroundColor: "#10B981",
              borderRadius: 12,
              width: 24,
              height: 24,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <CheckCircle2 size={14} color="white" />
          </View>
        )}
      </HapticPressable>
    );
  };

  const renderViewerModal = () => {
    const selectedState = selectedResource
      ? getResourceState(selectedResource)
      : null;

    return (
      <Modal visible={isViewerVisible} animationType="slide">
        <SafeAreaView style={styles.viewer}>
          <View style={styles.viewerHeader}>
            <TouchableOpacity
              onPress={() => setIsViewerVisible(false)}
              style={styles.viewerBackBtn}
            >
              <ArrowLeft size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.viewerHeaderCenter}>
              <Text style={styles.viewerHeaderTitle} numberOfLines={1}>
                Détails de la ressource
              </Text>
              <Text style={styles.viewerHeaderSubtitle} numberOfLines={1}>
                {selectedResource?.subject ?? "Bibliothèque"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() =>
                Share.share({
                  message: `Regarde ce cours : ${selectedResource?.title}`,
                })
              }
              style={styles.viewerShareBtn}
            >
              <Share2 size={22} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.viewerScroll}>
            <View style={styles.detailsHero}>
              <View style={styles.viewerBadges}>
                {selectedResource?.type && (
                  <View
                    style={[
                      styles.viewerTypeBadge,
                      { backgroundColor: selectedResource.color + "20" },
                    ]}
                  >
                    <Text
                      style={[
                        styles.viewerTypeBadgeText,
                        { color: selectedResource.color },
                      ]}
                    >
                      {selectedResource.type}
                    </Text>
                  </View>
                )}
                <View style={styles.viewerPricePill}>
                  <Text style={styles.viewerPricePillText}>
                    {selectedResource?.isPaid
                      ? selectedResource?.price
                        ? `${(selectedResource.price / 100).toFixed(2)} €`
                        : "Payant"
                      : "Gratuit"}
                  </Text>
                </View>
                {!!selectedResource?.grade && (
                  <View style={styles.viewerGradePill}>
                    <Text style={styles.viewerGradePillText}>
                      {selectedResource.grade}
                    </Text>
                  </View>
                )}
              </View>

              <Text style={styles.pageTitle}>{selectedResource?.title}</Text>
              <Text style={styles.viewerDescription}>
                {selectedResource?.content}
              </Text>
            </View>

            <View style={styles.viewerInfoGrid}>
              <View style={styles.viewerInfoPill}>
                <Text style={styles.viewerInfoLabel}>Accès</Text>
                <Text style={styles.viewerInfoValue}>
                  {selectedResource?.hasEntitlement
                    ? "Déjà dans votre bibliothèque"
                    : selectedResource?.isPaid
                      ? "Achat requis"
                      : "Ajout requis"}
                </Text>
              </View>
              <View style={styles.viewerInfoPill}>
                <Text style={styles.viewerInfoLabel}>Téléchargements</Text>
                <Text style={styles.viewerInfoValue}>
                  {selectedResource?.downloads ?? "0"}
                </Text>
              </View>
            </View>

            <View style={styles.viewerSourceCard}>
              {selectedResource?.uploader?.name ||
              selectedResource?.uploader?.email ? (
                <>
                  <Avatar
                    name={
                      selectedResource?.uploader?.name ||
                      selectedResource?.uploader?.email ||
                      "Tuteur"
                    }
                    size="md"
                  />
                  <View style={styles.viewerTutorInfo}>
                    <Text style={styles.viewerTutorLabel}>
                      {selectedResource?.isSystemResource
                        ? "Publié par"
                        : "Créé par"}
                    </Text>
                    <Text style={styles.viewerTutorName}>
                      {selectedResource?.uploader?.name ||
                        selectedResource?.uploader?.email}
                    </Text>
                  </View>
                </>
              ) : (
                <View style={styles.viewerSystemRow}>
                  <View style={styles.viewerSystemIcon}>
                    <Shield size={18} color={colors.success} />
                  </View>
                  <View>
                    <Text style={styles.viewerSystemLabel}>
                      Ressource officielle
                    </Text>
                    <Text style={styles.viewerSystemSublabel}>
                      Publiée par l&apos;administration
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {selectedResource?.summary &&
              selectedResource.summary.length > 0 && (
                <View style={styles.viewerPointsCard}>
                  <Text style={styles.subHeading}>Points clés</Text>
                  {selectedResource.summary.map((point, index) => (
                    <View key={index} style={styles.pointRow}>
                      <CheckCircle2 size={16} color={colors.success} />
                      <Text style={styles.pointText}>{point}</Text>
                    </View>
                  ))}
                </View>
              )}

            {!!selectedState && (
              <View style={styles.viewerStateNotice}>
                <Info size={16} color={colors.primary} />
                <Text style={styles.viewerStateNoticeText}>
                  {selectedState.canOpen
                    ? "Cette ressource est prête à être ouverte."
                    : selectedState.needsAddToLibrary
                      ? selectedState.blockedByPlan
                        ? "Votre abonnement actuel ne permet pas l'ajout de ressources gratuites."
                        : "Ajoutez cette ressource à votre bibliothèque pour l'utiliser."
                      : selectedState.blockedByPlan
                        ? "Votre abonnement actuel ne permet pas l'achat de ressources payantes."
                        : "Achetez cette ressource pour l'ajouter à votre bibliothèque."}
                </Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.viewerActions}>
            {selectedResource && selectedState?.canOpen ? (
              <TouchableOpacity
                style={[
                  styles.mainDownloadBtn,
                  selectedResource.type === "Interactive" && {
                    backgroundColor: "#00838F",
                  },
                ]}
                onPress={() => {
                  if (!selectedResource) return;
                  setIsViewerVisible(false);
                  openInAppViewer(selectedResource);
                  trackDownloadMutation.mutate(selectedResource.id);
                }}
              >
                {selectedResource.type === "Interactive" ? (
                  <>
                    <Globe size={20} color="white" />
                    <Text style={styles.mainDownloadText}>▶ Lancer</Text>
                  </>
                ) : (
                  <>
                    <Download size={20} color="white" />
                    <Text style={styles.mainDownloadText}>
                      Ouvrir le fichier
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            ) : selectedResource &&
              selectedState?.needsPurchase &&
              !selectedState.blockedByPlan ? (
              <TouchableOpacity
                style={styles.buyButton}
                onPress={() => handlePurchase(selectedResource)}
              >
                <CreditCard size={20} color="white" />
                <Text style={styles.buyButtonText}>
                  Acheter pour{" "}
                  {selectedResource?.price
                    ? `${(selectedResource.price / 100).toFixed(2)} €`
                    : "voir le prix"}
                </Text>
              </TouchableOpacity>
            ) : selectedResource &&
              selectedState?.needsAddToLibrary &&
              !selectedState.blockedByPlan ? (
              <TouchableOpacity
                style={styles.addToLibraryBtn}
                onPress={async () => {
                  if (!selectedResource) return;
                  try {
                    await addToLibraryMutation.mutateAsync(selectedResource.id);
                    Haptics.notificationAsync(
                      Haptics.NotificationFeedbackType.Success,
                    );
                    setIsViewerVisible(false);
                  } catch (error) {
                    showFeedback("error", "Erreur", extractErrorMessage(error));
                  }
                }}
                disabled={addToLibraryMutation.isPending}
              >
                {selectedResource?.hasEntitlement ? (
                  <BookmarkCheck size={20} color="white" />
                ) : (
                  <BookmarkPlus size={20} color="white" />
                )}
                <Text style={styles.addToLibraryText}>
                  {addToLibraryMutation.isPending
                    ? "Ajout en cours..."
                    : "Ajouter à ma bibliothèque"}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.mainDownloadBtn, styles.upgradeActionBtn]}
                onPress={() => {
                  promptUpgrade();
                }}
              >
                <Info size={20} color="white" />
                <Text style={styles.mainDownloadText}>Voir les offres</Text>
              </TouchableOpacity>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerLabel}>DOCUMENTS</Text>
          <Text style={styles.headerTitle}>Bibliothèque</Text>
        </View>
        <TouchableOpacity
          style={[
            styles.filterBtn,
            activeFiltersCount > 0 && styles.filterBtnActive,
          ]}
          onPress={() => setShowFilters(true)}
        >
          <Filter size={20} color={colors.textPrimary} />
          {activeFiltersCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFiltersCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* My lessons banner — shortcut to parent lesson management */}
      <TouchableOpacity
        style={styles.myLessonsBanner}
        onPress={() => router.push("/parent/lessons")}
        activeOpacity={0.8}
      >
        <View style={styles.myLessonsIcon}>
          <BookOpen size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.myLessonsTitle}>Mes leçons</Text>
          <Text style={styles.myLessonsSubtitle}>
            Créer et gérer vos leçons réutilisables
          </Text>
        </View>
        <ChevronRight size={18} color={colors.textMuted} />
      </TouchableOpacity>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "browse" && styles.tabActive]}
          onPress={() => setActiveTab("browse")}
        >
          <LayoutGrid
            size={16}
            color={
              activeTab === "browse" ? colors.primary : colors.textSecondary
            }
          />
          <Text
            style={[
              styles.tabText,
              activeTab === "browse" && styles.tabTextActive,
            ]}
          >
            Parcourir
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === "owned" && styles.tabActive]}
          onPress={() => setActiveTab("owned")}
        >
          <FolderHeart
            size={16}
            color={
              activeTab === "owned" ? colors.primary : colors.textSecondary
            }
          />
          <Text
            style={[
              styles.tabText,
              activeTab === "owned" && styles.tabTextActive,
            ]}
          >
            Mes ressources
          </Text>
          {ownedResources.length > 0 && (
            <View
              style={[
                styles.tabBadge,
                activeTab === "owned" && styles.tabBadgeActive,
              ]}
            >
              <Text
                style={[
                  styles.tabBadgeText,
                  activeTab === "owned" && styles.tabBadgeTextActive,
                ]}
              >
                {ownedResources.length}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.quickFilters}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContainer}
        >
          {(["all", "PDF", "Video", "Exercice"] as ResourceType[]).map(
            (type) => (
              <HapticPressable
                key={type}
                style={[
                  styles.quickFilterChip,
                  selectedType === type && styles.quickFilterChipActive,
                ]}
                onPress={() => setSelectedType(type)}
                hapticType="selection"
                scale={0.95}
              >
                <Text
                  style={[
                    styles.quickFilterText,
                    selectedType === type && styles.quickFilterTextActive,
                  ]}
                >
                  {type === "all" ? "Tout" : type}
                </Text>
              </HapticPressable>
            ),
          )}
          <View style={styles.quickFilterDivider} />
          {(["all", "free", "paid"] as PriceFilter[]).map((price) => (
            <HapticPressable
              key={price}
              style={[
                styles.quickFilterChip,
                selectedPrice === price && styles.quickFilterChipActive,
              ]}
              onPress={() => setSelectedPrice(price)}
              hapticType="selection"
              scale={0.95}
            >
              <Text
                style={[
                  styles.quickFilterText,
                  selectedPrice === price && styles.quickFilterTextActive,
                ]}
              >
                {price === "all"
                  ? "Prix"
                  : price === "free"
                    ? "Gratuit"
                    : "Payant"}
              </Text>
              {price === "all" && (
                <ChevronDown size={14} color={colors.textSecondary} />
              )}
            </HapticPressable>
          ))}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredResources}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          renderItem={renderResourceCard}
          refreshing={isRefetching && !isLoading}
          onRefresh={() => {
            refetch();
          }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <BookOpen size={48} color={colors.textSecondary} />
              <Text style={styles.emptyText}>
                {activeTab === "owned"
                  ? "Vous n'avez pas encore de ressources"
                  : "Aucune ressource trouvée"}
              </Text>
              {activeFiltersCount > 0 && (
                <TouchableOpacity
                  style={styles.clearFiltersEmpty}
                  onPress={clearFilters}
                >
                  <Text style={styles.clearFiltersEmptyText}>
                    Réinitialiser les filtres
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {renderFilterPanel()}
      {renderViewerModal()}

      {activeViewer?.type === "webview" && (
        <WebViewViewer
          visible
          resourceId={activeViewer.resourceId}
          resourceTitle={activeViewer.resourceTitle}
          onClose={() => setActiveViewer(null)}
        />
      )}
      {activeViewer?.type === "pdf" && (
        <PdfViewer
          visible
          resourceId={activeViewer.resourceId}
          resourceTitle={activeViewer.resourceTitle}
          onClose={() => setActiveViewer(null)}
        />
      )}
      {activeViewer?.type === "video" && (
        <VideoViewer
          visible
          resourceId={activeViewer.resourceId}
          resourceTitle={activeViewer.resourceTitle}
          onClose={() => setActiveViewer(null)}
        />
      )}

      <Modal
        visible={feedbackModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setFeedbackModal((prev) => ({ ...prev, visible: false }))
        }
      >
        <Pressable
          style={styles.upgradeModalOverlay}
          onPress={() =>
            setFeedbackModal((prev) => ({ ...prev, visible: false }))
          }
        >
          <Pressable
            style={styles.upgradeModalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View
              style={[
                styles.upgradeModalIcon,
                feedbackModal.type === "success" && styles.feedbackModalSuccess,
                feedbackModal.type === "error" && styles.feedbackModalError,
                (feedbackModal.type === "info" ||
                  feedbackModal.type === "purchase") &&
                  styles.upgradeModalIconInfo,
              ]}
            >
              {feedbackModal.type === "success" && (
                <CheckCircle2 size={32} color={colors.success} />
              )}
              {feedbackModal.type === "error" && (
                <X size={32} color={colors.error} />
              )}
              {feedbackModal.type === "info" && (
                <Info size={32} color={THEME_COLORS.primary.DEFAULT} />
              )}
              {feedbackModal.type === "purchase" && (
                <CreditCard size={32} color={THEME_COLORS.primary.DEFAULT} />
              )}
            </View>

            <Text style={styles.upgradeModalTitle}>{feedbackModal.title}</Text>
            <Text style={styles.upgradeModalMessage}>
              {feedbackModal.message}
            </Text>

            <View style={styles.upgradeModalButtons}>
              {feedbackModal.onConfirm && (
                <TouchableOpacity
                  style={[
                    styles.upgradeModalBtn,
                    styles.upgradeModalBtnPrimary,
                  ]}
                  onPress={feedbackModal.onConfirm}
                >
                  <Text
                    style={[
                      styles.upgradeModalBtnText,
                      styles.upgradeModalBtnTextPrimary,
                    ]}
                  >
                    {feedbackModal.type === "purchase"
                      ? `Acheter${feedbackModal.priceLabel ? ` — ${feedbackModal.priceLabel}` : ""}`
                      : "OK"}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.upgradeModalBtn}
                onPress={() =>
                  setFeedbackModal((prev) => ({ ...prev, visible: false }))
                }
              >
                <Text style={styles.upgradeModalBtnText}>
                  {feedbackModal.onConfirm ? "Annuler" : "Fermer"}
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={upgradeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUpgradeModalVisible(false)}
      >
        <Pressable
          style={styles.upgradeModalOverlay}
          onPress={() => setUpgradeModalVisible(false)}
        >
          <Pressable
            style={styles.upgradeModalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View
              style={[styles.upgradeModalIcon, styles.upgradeModalIconInfo]}
            >
              <Info size={32} color={THEME_COLORS.primary.DEFAULT} />
            </View>

            <Text style={styles.upgradeModalTitle}>Abonnement requis</Text>
            <Text style={styles.upgradeModalMessage}>
              {upgradeModalPlanName
                ? `Cette ressource nécessite un abonnement supérieur. Passez à l'offre "${upgradeModalPlanName}" pour y accéder.`
                : "Cette ressource nécessite un abonnement supérieur pour y accéder."}
            </Text>

            <View style={styles.upgradeModalButtons}>
              <TouchableOpacity
                style={[styles.upgradeModalBtn, styles.upgradeModalBtnPrimary]}
                onPress={() => {
                  setUpgradeModalVisible(false);
                  router.push("/parent/profile/subscription");
                }}
              >
                <Text
                  style={[
                    styles.upgradeModalBtnText,
                    styles.upgradeModalBtnTextPrimary,
                  ]}
                >
                  Voir les offres
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.upgradeModalBtn}
                onPress={() => setUpgradeModalVisible(false)}
              >
                <Text style={styles.upgradeModalBtnText}>Plus tard</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    myLessonsBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginHorizontal: THEME.spacing.xxl,
      marginBottom: THEME.spacing.md,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: THEME.radius.lg,
      borderWidth: 1,
      borderColor: colors.accent + "33",
      backgroundColor: colors.accentLight,
    },
    myLessonsIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    myLessonsTitle: {
      fontSize: 14,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    myLessonsSubtitle: {
      marginTop: 2,
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
    },
    tabs: {
      flexDirection: "row",
      marginHorizontal: THEME.spacing.xxl,
      marginBottom: THEME.spacing.md,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: THEME.radius.lg,
      padding: 4,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tab: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
      borderRadius: THEME.radius.md,
    },
    tabActive: {
      backgroundColor: colors.surface,
      boxShadow: "0 2px 4px rgba(0, 0, 0, 0.05)",
    },
    tabText: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.textSecondary,
    },
    tabTextActive: {
      color: colors.primary,
      fontWeight: "600",
    },
    tabBadge: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 10,
      minWidth: 20,
      height: 20,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 6,
    },
    tabBadgeActive: {
      backgroundColor: colors.primary,
    },
    tabBadgeText: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    tabBadgeTextActive: {
      color: colors.textOnPrimary,
    },
    subscriptionBar: {
      marginHorizontal: THEME.spacing.xxl,
      marginTop: THEME.spacing.md,
      marginBottom: THEME.spacing.xs,
    },
    subscriptionBarActive: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#FEF3C7",
      borderRadius: THEME.radius.lg,
      padding: THEME.spacing.md,
      borderWidth: 1,
      borderColor: "#FCD34D",
    },
    subscriptionBarInactive: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#F3F4F6",
      borderRadius: THEME.radius.lg,
      padding: THEME.spacing.md,
      borderWidth: 1,
      borderColor: "#E5E7EB",
    },
    subscriptionBarIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
      marginRight: THEME.spacing.md,
    },
    subscriptionBarContent: { flex: 1 },
    subscriptionBarTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    subscriptionBarSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    subscriptionBarBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#D1FAE5",
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
    },
    subscriptionBarBadgeText: {
      fontSize: 11,
      fontWeight: "600",
      color: "#059669",
    },
    subscriptionBarUpgrade: {
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
    },
    subscriptionBarUpgradeText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textOnPrimary,
    },
    header: {
      paddingHorizontal: THEME.spacing.xxl,
      paddingVertical: THEME.spacing.md,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    headerLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
      letterSpacing: 1.2,
      marginBottom: 4,
    },
    headerTitle: {
      fontFamily: "Fredoka_400Regular",
      fontSize: 28,
      color: colors.textPrimary,
    },
    filterBtn: {
      padding: 10,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: THEME.radius.md,
      flexDirection: "row",
      alignItems: "center",
    },
    filterBtnActive: {
      backgroundColor: colors.primary,
    },
    filterBadge: {
      position: "absolute",
      top: -4,
      right: -4,
      backgroundColor: colors.error,
      width: 18,
      height: 18,
      borderRadius: 9,
      justifyContent: "center",
      alignItems: "center",
    },
    filterBadgeText: {
      color: colors.textOnPrimary,
      fontSize: 10,
      fontWeight: "700",
    },
    searchBox: {
      marginHorizontal: THEME.spacing.xxl,
      marginBottom: THEME.spacing.md,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      padding: THEME.spacing.md,
      borderRadius: THEME.radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: { flex: 1, marginLeft: 10, fontSize: 16 },
    quickFilters: {
      marginBottom: THEME.spacing.md,
    },
    filterContainer: {
      paddingHorizontal: THEME.spacing.xxl,
      gap: THEME.spacing.sm,
      flexDirection: "row",
      alignItems: "center",
    },
    quickFilterChip: {
      paddingHorizontal: THEME.spacing.lg,
      paddingVertical: 7,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    quickFilterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    quickFilterText: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    quickFilterTextActive: {
      color: colors.textOnPrimary,
    },
    quickFilterDivider: {
      width: 1,
      height: 20,
      backgroundColor: colors.border,
      marginHorizontal: 4,
    },
    listContainer: {
      paddingHorizontal: THEME.spacing.xxl,
      paddingBottom: 120,
    },
    emptyContainer: {
      alignItems: "center",
      paddingVertical: 60,
    },
    emptyText: {
      fontSize: 16,
      color: colors.textSecondary,
      marginTop: 12,
    },
    clearFiltersEmpty: {
      marginTop: 16,
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
    },
    clearFiltersEmptyText: {
      fontSize: 14,
      color: colors.primary,
      fontWeight: "500",
    },

    // Card styles
    card: {
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.xl,
      marginBottom: 16,
      padding: THEME.spacing.lg,
      boxShadow: THEME.shadows.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: THEME.spacing.sm,
    },
    cardBadges: {
      flexDirection: "row",
      gap: 6,
    },
    typeBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },
    typeBadgeText: {
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 0.5,
    },
    systemBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      backgroundColor: "#D1FAE5",
      borderRadius: 12,
    },
    systemBadgeText: {
      fontSize: 10,
      fontWeight: "600",
      color: "#059669",
    },
    cardPrice: {},
    paidBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      backgroundColor: colors.accentLight,
      borderRadius: 12,
    },
    paidBadgeText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    freeBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      backgroundColor: "#D1FAE5",
      borderRadius: 12,
    },
    freeBadgeText: {
      fontSize: 11,
      fontWeight: "600",
      color: "#059669",
    },
    cardTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 6,
      lineHeight: 22,
    },
    cardMeta: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: THEME.spacing.sm,
    },
    cardSubject: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    cardDot: {
      marginHorizontal: 6,
      color: colors.textSecondary,
    },
    cardLevel: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    cardSummary: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
      marginBottom: THEME.spacing.md,
    },
    cardStateRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: THEME.spacing.md,
      gap: 10,
    },
    cardStateBadge: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      borderWidth: 1,
    },
    cardStateBadgeOwned: {
      backgroundColor: "#DCFCE7",
      borderColor: "#86EFAC",
    },
    cardStateBadgeBlocked: {
      backgroundColor: "#FEE2E2",
      borderColor: "#FCA5A5",
    },
    cardStateBadgePending: {
      backgroundColor: colors.surfaceSecondary,
      borderColor: colors.border,
    },
    cardStateBadgeText: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    cardActionHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.accentLight,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    cardActionHintText: {
      fontSize: 11,
      color: colors.primary,
      fontWeight: "700",
    },
    cardFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    cardStats: {
      flexDirection: "row",
      gap: 16,
    },
    statItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    statText: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    cardTutor: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    tutorName: {
      fontSize: 12,
      color: colors.textSecondary,
      maxWidth: 80,
    },
    systemIcon: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: "#D1FAE5",
      justifyContent: "center",
      alignItems: "center",
    },
    lockedOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      borderRadius: THEME.radius.xl,
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    lockedText: {
      color: "white",
      fontSize: 14,
      fontWeight: "600",
    },

    // Filter panel
    filterOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "flex-end",
    },
    filterPanel: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: THEME.radius.xl,
      borderTopRightRadius: THEME.radius.xl,
      maxHeight: "80%",
    },
    filterPanelHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: THEME.spacing.xxl,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    filterPanelTitle: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    filterPanelContent: {
      padding: THEME.spacing.xxl,
    },
    filterSection: {
      marginBottom: THEME.spacing.xl,
    },
    filterSectionTitle: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: THEME.spacing.md,
    },
    filterChips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterChipText: {
      fontSize: 14,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    filterChipTextActive: {
      color: colors.textOnPrimary,
    },
    subjectScroll: {
      marginHorizontal: -THEME.spacing.xxl,
      paddingHorizontal: THEME.spacing.xxl,
    },
    filterPanelFooter: {
      flexDirection: "row",
      padding: THEME.spacing.xxl,
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    clearFiltersBtn: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: THEME.radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
    },
    clearFiltersText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    applyFiltersBtn: {
      flex: 2,
      paddingVertical: 14,
      borderRadius: THEME.radius.lg,
      backgroundColor: colors.primary,
      alignItems: "center",
    },
    applyFiltersText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textOnPrimary,
    },

    // Viewer
    viewer: { flex: 1, backgroundColor: colors.surfaceSecondary },
    viewerHeader: {
      padding: 16,
      backgroundColor: colors.surface,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    viewerHeaderCenter: {
      flex: 1,
      marginHorizontal: 8,
    },
    viewerBackBtn: { padding: 4 },
    viewerHeaderTitle: {
      fontWeight: "700",
      fontSize: 15,
      color: colors.textPrimary,
      textAlign: "left",
    },
    viewerHeaderSubtitle: {
      marginTop: 2,
      fontSize: 12,
      color: colors.textSecondary,
      textAlign: "left",
    },
    viewerShareBtn: { padding: 4 },
    viewerScroll: {
      padding: THEME.spacing.lg,
      paddingBottom: THEME.spacing.xxl,
      gap: THEME.spacing.md,
    },
    detailsHero: {
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.xl,
      padding: THEME.spacing.xl,
      borderWidth: 1,
      borderColor: colors.border,
      boxShadow: THEME.shadows.card,
    },
    viewerBadges: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 14,
      flexWrap: "wrap",
    },
    viewerTypeBadge: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 14,
    },
    viewerTypeBadgeText: {
      fontWeight: "700",
      fontSize: 12,
    },
    viewerPricePill: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    viewerPricePillText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    viewerGradePill: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: "#E0E7FF",
    },
    viewerGradePillText: {
      fontSize: 12,
      fontWeight: "700",
      color: "#3730A3",
    },
    viewerSystemBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      backgroundColor: "#D1FAE5",
      borderRadius: 14,
    },
    viewerSystemBadgeText: {
      fontSize: 11,
      fontWeight: "600",
      color: "#059669",
    },
    pageSubject: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 12,
      marginBottom: 4,
    },
    pageTitle: {
      fontSize: 22,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 10,
      lineHeight: 28,
    },
    viewerDescription: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.textSecondary,
    },
    viewerSourceCard: {
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: THEME.spacing.lg,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    viewerTutorRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 16,
    },
    viewerTutorInfo: { marginLeft: 12 },
    viewerTutorLabel: {
      fontSize: 11,
      color: colors.textSecondary,
    },
    viewerTutorName: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    viewerSystemRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    viewerSystemIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "#D1FAE5",
      justifyContent: "center",
      alignItems: "center",
    },
    viewerSystemLabel: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    viewerSystemSublabel: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    viewerStats: {
      flexDirection: "row",
      gap: 20,
      marginBottom: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    viewerStatItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    viewerStatText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    viewerInfoGrid: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 4,
    },
    viewerInfoPill: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    viewerInfoLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      marginBottom: 3,
      fontWeight: "600",
    },
    viewerInfoValue: {
      fontSize: 13,
      color: colors.textPrimary,
      fontWeight: "700",
    },
    viewerPointsCard: {
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: THEME.spacing.lg,
    },
    viewerStateNotice: {
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: THEME.spacing.md,
      flexDirection: "row",
      gap: 10,
      alignItems: "flex-start",
    },
    viewerStateNoticeText: {
      flex: 1,
      fontSize: 13,
      lineHeight: 19,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    realWriting: {
      fontSize: 16,
      lineHeight: 26,
      color: colors.textPrimary,
      marginBottom: 25,
    },
    subHeading: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 15,
    },
    pointRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: 12,
      gap: 10,
    },
    pointText: {
      flex: 1,
      fontSize: 15,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    footerNote: {
      marginTop: 40,
      paddingTop: 20,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      alignItems: "center",
    },
    noteText: { fontSize: 11, color: colors.textMuted },
    viewerActions: { padding: 20, backgroundColor: colors.surface },
    mainDownloadBtn: {
      backgroundColor: colors.primary,
      padding: 18,
      borderRadius: THEME.radius.lg,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
    },
    upgradeActionBtn: {
      backgroundColor: "#2563EB",
    },
    mainDownloadText: {
      color: colors.textOnPrimary,
      fontWeight: "700",
      fontSize: 16,
    },
    buyButton: {
      backgroundColor: "#F59E0B",
      padding: 18,
      borderRadius: THEME.radius.lg,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
    },
    buyButtonText: {
      color: "white",
      fontWeight: "700",
      fontSize: 16,
    },
    addToLibraryBtn: {
      backgroundColor: colors.success,
      padding: 16,
      borderRadius: 14,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
    },
    addToLibraryText: {
      color: "white",
      fontWeight: "700",
      fontSize: 16,
    },

    // Upgrade modal
    upgradeModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    upgradeModalContent: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 24,
      width: "100%",
      alignItems: "center",
      shadowColor: THEME_COLORS.neutral.black,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15,
      shadowRadius: 24,
      elevation: 8,
    },
    upgradeModalIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
      backgroundColor: colors.surfaceTertiary,
    },
    upgradeModalIconInfo: {
      backgroundColor: THEME_COLORS.primary[100],
    },
    feedbackModalSuccess: {
      backgroundColor: THEME_COLORS.success + "20",
    },
    feedbackModalError: {
      backgroundColor: THEME_COLORS.error.DEFAULT + "20",
    },
    upgradeModalTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      fontWeight: "700",
      color: colors.textPrimary,
      textAlign: "center",
      marginBottom: 8,
    },
    upgradeModalMessage: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
      marginBottom: 24,
    },
    upgradeModalButtons: {
      width: "100%",
      gap: 10,
    },
    upgradeModalBtn: {
      paddingVertical: 12,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    upgradeModalBtnPrimary: {
      backgroundColor: colors.primary,
    },
    upgradeModalBtnText: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    upgradeModalBtnTextPrimary: {
      color: colors.textOnPrimary,
    },
    upgradeModalClose: {
      marginTop: 16,
      padding: 8,
    },
  });
