import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Image,
  Alert,
} from "react-native";
import * as FileSystem from "expo-file-system";
import { useLocalSearchParams } from "expo-router";
import {
  PdfViewer,
  VideoViewer,
  WebViewViewer,
} from "@/components/resource-viewers";
import * as Sharing from "expo-sharing";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BookOpen,
  FileText,
  Video,
  Music,
  Image as ImageIcon,
  File,
  Globe,
  Download,
  Eye,
  Plus,
  X,
  Search,
  Check,
  CheckCircle,
  AlertCircle,
  Lock,
  Unlock,
  ArrowUpDown,
  Upload,
  BarChart2,
  ShoppingCart,
  Library,
  TrendingUp,
  RefreshCcw,
  Users,
  Archive,
} from "lucide-react-native";

import {
  useResources,
  useUploadResource,
  useUpdateResource,
  resolveResourceUrl,
  type ResourceActivity,
} from "@/hooks/api/resources";
import { useMyTutorProfile } from "@/hooks/api/tutors";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import * as DocumentPicker from "expo-document-picker";
import { VideoView, useVideoPlayer } from "expo-video";

const SUBJECT_NORMALIZATION: Record<string, string> = {
  Maths: "Mathématiques",
  Math: "Mathématiques",
  Français: "Français",
  Sciences: "Sciences",
  Anglais: "Anglais",
};

const STATUS_COLORS = {
  PUBLISHED: { bg: "#DCFCE7", text: "#166534", label: "Publié" },
  DRAFT: { bg: "#FEF3C7", text: "#92400E", label: "Brouillon" },
  ARCHIVED: { bg: "#FEE2E2", text: "#991B1B", label: "Archivé" },
};

const TYPE_ICONS: Record<
  string,
  React.ComponentType<{ size?: number; color?: string }>
> = {
  document: FileText,
  video: Video,
  audio: Music,
  image: ImageIcon,
  other: File,
  interactive: Globe,
};

const TYPE_COLORS: Record<string, { bg: string; color: string }> = {
  document: { bg: "#EEF2FF", color: "#6366F1" },
  video: { bg: "#F0FDF4", color: "#16A34A" },
  audio: { bg: "#FFF7ED", color: "#EA580C" },
  image: { bg: "#FDF2F8", color: "#DB2777" },
  other: { bg: "#F3F4F6", color: "#6B7280" },
  interactive: { bg: "#E0F7FA", color: "#00838F" },
};

// ─── Skeleton primitives ──────────────────────────────────────────────────

function SkeletonBox({
  width,
  height,
  borderRadius = 8,
  style,
  color,
}: {
  width?: number | string;
  height: number;
  borderRadius?: number;
  style?: object;
  color?: string;
}) {
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width: width ?? "100%",
          height,
          borderRadius,
          backgroundColor: color ?? "#E2E8F0",
          opacity,
        },
        style,
      ]}
    />
  );
}

function StatCardSkeleton({
  skeletonColor,
  cardStyle,
}: {
  skeletonColor?: string;
  cardStyle?: object;
}) {
  return (
    <View style={[skeletonStyles.statCard, cardStyle]}>
      <SkeletonBox width={28} height={28} borderRadius={8} />
      <SkeletonBox
        width={36}
        height={20}
        borderRadius={6}
        style={{ marginTop: 6 }}
      />
      <SkeletonBox
        width={52}
        height={12}
        borderRadius={4}
        style={{ marginTop: 4 }}
      />
    </View>
  );
}

function ResourceCardSkeleton({
  skeletonColor,
  cardStyle,
}: {
  skeletonColor?: string;
  cardStyle?: object;
}) {
  return (
    <View style={[skeletonStyles.card, cardStyle]}>
      {/* Header row */}
      <View style={skeletonStyles.headerRow}>
        <SkeletonBox width={44} height={44} borderRadius={12} />
        <View style={skeletonStyles.headerInfo}>
          <SkeletonBox width="70%" height={14} borderRadius={5} />
          <SkeletonBox
            width="40%"
            height={11}
            borderRadius={4}
            style={{ marginTop: 6 }}
          />
        </View>
      </View>
      {/* Badges row */}
      <View style={skeletonStyles.badgeRow}>
        <SkeletonBox width={72} height={22} borderRadius={10} />
        <SkeletonBox width={52} height={22} borderRadius={10} />
      </View>
      {/* Stats row */}
      <View style={skeletonStyles.statsRow}>
        <SkeletonBox width={60} height={14} borderRadius={4} />
        <SkeletonBox width={60} height={14} borderRadius={4} />
      </View>
      {/* Actions row */}
      <View style={skeletonStyles.actionsRow}>
        <SkeletonBox height={34} borderRadius={10} style={{ flex: 1 }} />
        <SkeletonBox height={34} borderRadius={10} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const skeletonStyles = StyleSheet.create({
  statCard: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 4,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    gap: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerInfo: {
    flex: 1,
    gap: 6,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 8,
  },
  statsRow: {
    flexDirection: "row",
    gap: 16,
    paddingTop: 4,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 2,
  },
});

// ─── Activity Modal ────────────────────────────────────────────────────────

// Returns "il y a X jours / heures / minutes" or the full date if older than 30 days
function relativeDate(dateStr: string): string {
  const now = Date.now();
  const ms = now - new Date(dateStr).getTime();
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(ms / 86_400_000);
  if (minutes < 2) return "À l'instant";
  if (minutes < 60) return `Il y a ${minutes} min`;
  if (hours < 24) return `Il y a ${hours}h`;
  if (days < 30) return `Il y a ${days}j`;
  return new Date(dateStr).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ParentAvatar({
  firstName,
  lastName,
  avatarUrl,
  size = 44,
}: {
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  size?: number;
}) {
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  // simple hash for a consistent hue from the name
  const hue =
    ((firstName.charCodeAt(0) ?? 65) * 37 +
      (lastName.charCodeAt(0) ?? 65) * 17) %
    360;
  const bg = `hsl(${hue},55%,88%)`;
  const fg = `hsl(${hue},45%,32%)`;

  if (avatarUrl) {
    return (
      <Image
        source={{ uri: avatarUrl }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
        }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          fontSize: size * 0.36,
          fontWeight: "700",
          color: fg,
          letterSpacing: 0.5,
        }}
      >
        {initials}
      </Text>
    </View>
  );
}

function ActivityModal({
  resource,
  visible,
  onClose,
}: {
  resource: Resource | null;
  visible: boolean;
  onClose: () => void;
}) {
  // Use bundled activity data — no separate network request needed
  const activity = resource?.activity ?? null;
  const isPaid = resource?.isPaid ?? false;

  const totalRevenue =
    activity?.type === "orders"
      ? activity.entries.reduce(
          (sum, e) => sum + (e.status === "PAID" ? e.amount : 0),
          0,
        )
      : 0;

  const totalRefunds =
    activity?.type === "orders"
      ? activity.entries.filter((e) => e.status === "REFUNDED").length
      : 0;

  const entries = activity?.entries ?? [];

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={activityStyles.overlay}>
        <View style={activityStyles.sheet}>
          {/* ── Header ── */}
          <View style={activityStyles.header}>
            <View style={activityStyles.headerLeft}>
              <View
                style={[
                  activityStyles.headerIconWrap,
                  { backgroundColor: isPaid ? "#EEF2FF" : "#F5F3FF" },
                ]}
              >
                {isPaid ? (
                  <ShoppingCart size={18} color="#6366F1" />
                ) : (
                  <Library size={18} color="#8B5CF6" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={activityStyles.headerTitle}>
                  {isPaid ? "Historique des achats" : "Ajouts bibliothèque"}
                </Text>
                <Text style={activityStyles.headerSub} numberOfLines={1}>
                  {resource?.title ?? ""}
                </Text>
              </View>
            </View>
            <TouchableOpacity style={activityStyles.closeBtn} onPress={onClose}>
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* ── Summary row ── */}
          <View style={activityStyles.summaryRow}>
            {isPaid ? (
              <>
                <View style={activityStyles.summaryCard}>
                  <View
                    style={[
                      activityStyles.summaryIcon,
                      { backgroundColor: "#EEF2FF" },
                    ]}
                  >
                    <Users size={15} color="#6366F1" />
                  </View>
                  <Text style={activityStyles.summaryValue}>
                    {entries.length}
                  </Text>
                  <Text style={activityStyles.summaryLabel}>Acheteurs</Text>
                </View>
                <View style={activityStyles.summaryCard}>
                  <View
                    style={[
                      activityStyles.summaryIcon,
                      { backgroundColor: "#F0FDF4" },
                    ]}
                  >
                    <TrendingUp size={15} color="#16A34A" />
                  </View>
                  <Text
                    style={[activityStyles.summaryValue, { color: "#16A34A" }]}
                  >
                    {(totalRevenue / 100).toFixed(2)}€
                  </Text>
                  <Text style={activityStyles.summaryLabel}>Revenus</Text>
                </View>
                <View style={activityStyles.summaryCard}>
                  <View
                    style={[
                      activityStyles.summaryIcon,
                      { backgroundColor: "#FEF2F2" },
                    ]}
                  >
                    <RefreshCcw size={15} color="#EF4444" />
                  </View>
                  <Text
                    style={[activityStyles.summaryValue, { color: "#EF4444" }]}
                  >
                    {totalRefunds}
                  </Text>
                  <Text style={activityStyles.summaryLabel}>Remboursés</Text>
                </View>
              </>
            ) : (
              <View style={[activityStyles.summaryCard, { flex: 1 }]}>
                <View
                  style={[
                    activityStyles.summaryIcon,
                    { backgroundColor: "#F5F3FF" },
                  ]}
                >
                  <Library size={15} color="#8B5CF6" />
                </View>
                <Text
                  style={[activityStyles.summaryValue, { color: "#7C3AED" }]}
                >
                  {entries.length}
                </Text>
                <Text style={activityStyles.summaryLabel}>
                  {entries.length === 1 ? "Parent abonné" : "Parents abonnés"}
                </Text>
              </View>
            )}
          </View>

          {/* ── List header ── */}
          <View style={activityStyles.listHeader}>
            {isPaid ? (
              <ShoppingCart size={13} color="#64748B" />
            ) : (
              <Library size={13} color="#64748B" />
            )}
            <Text style={activityStyles.listHeaderText}>
              {isPaid ? "Détail des transactions" : "Détail des accès"}
            </Text>
            <View style={activityStyles.countBadge}>
              <Text style={activityStyles.countBadgeText}>
                {entries.length}
              </Text>
            </View>
          </View>

          {/* ── Entries ── */}
          <ScrollView
            style={activityStyles.list}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={activityStyles.listContent}
          >
            {entries.length === 0 ? (
              <View style={activityStyles.centeredState}>
                {isPaid ? (
                  <ShoppingCart size={40} color="#CBD5E1" />
                ) : (
                  <Library size={40} color="#CBD5E1" />
                )}
                <Text style={activityStyles.emptyTitle}>
                  {isPaid ? "Aucun achat" : "Aucun ajout"}
                </Text>
                <Text style={activityStyles.emptySubtitle}>
                  {isPaid
                    ? "L'historique apparaîtra ici après le premier achat."
                    : "Les ajouts à la bibliothèque apparaîtront ici."}
                </Text>
              </View>
            ) : (
              entries.map((entry, index) => {
                const firstName = entry.firstName ?? "";
                const lastName = entry.lastName ?? "";
                const avatarUrl = entry.avatarUrl ?? null;
                const fullName =
                  `${firstName} ${lastName}`.trim() || entry.email;

                return (
                  <View
                    key={entry.id}
                    style={[
                      activityStyles.entryCard,
                      index < entries.length - 1 &&
                        activityStyles.entryCardBorder,
                    ]}
                  >
                    {/* Avatar + name block */}
                    <View style={activityStyles.entryTop}>
                      <ParentAvatar
                        firstName={firstName}
                        lastName={lastName}
                        avatarUrl={avatarUrl}
                        size={44}
                      />
                      <View style={activityStyles.entryNameBlock}>
                        <Text
                          style={activityStyles.entryFullName}
                          numberOfLines={1}
                        >
                          {fullName}
                        </Text>
                        <Text
                          style={activityStyles.entryEmail}
                          numberOfLines={1}
                        >
                          {entry.email}
                        </Text>
                      </View>
                    </View>

                    {/* Date row */}
                    <View style={activityStyles.entryDateRow}>
                      <Eye size={11} color="#94A3B8" />
                      <Text style={activityStyles.entryRelDate}>
                        {relativeDate(entry.date)}
                      </Text>
                      <Text style={activityStyles.entryFullDate}>
                        {new Date(entry.date).toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const activityStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 36,
    maxHeight: "90%",
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  headerIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1E293B",
  },
  headerSub: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  // Summary
  summaryRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  summaryIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1E293B",
  },
  summaryLabel: {
    fontSize: 10,
    color: "#94A3B8",
    textAlign: "center",
  },

  // List header
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  listHeaderText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
    flex: 1,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  countBadge: {
    backgroundColor: "#EEF2FF",
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6366F1",
  },

  // Scroll list
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },

  // Empty state
  centeredState: {
    alignItems: "center",
    paddingVertical: 48,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
    marginTop: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: "#94A3B8",
    textAlign: "center",
    paddingHorizontal: 32,
  },

  // Entry card
  entryCard: {
    paddingVertical: 14,
    gap: 10,
  },
  entryCardBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  entryTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  entryNameBlock: {
    flex: 1,
    gap: 2,
  },
  entryFullName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  entryEmail: {
    fontSize: 12,
    color: "#64748B",
  },
  entryAmountBlock: {
    alignItems: "flex-end",
    gap: 4,
  },
  entryAmount: {
    fontSize: 15,
    fontWeight: "700",
  },
  entryStatusBadge: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  entryStatusText: {
    fontSize: 10,
    fontWeight: "700",
  },
  libraryBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F5F3FF",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  libraryBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#7C3AED",
  },
  entryDateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingLeft: 56, // align under name (44px avatar + 12px gap)
  },
  entryRelDate: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  entryFullDate: {
    fontSize: 11,
    color: "#94A3B8",
  },
});

// ─── Main Screen ────────────────────────────────────────────────────────────

interface Resource {
  id: string;
  title: string;
  description: string | null;
  type: string;
  subject: string;
  fileUrl: string;
  fileSize: string | null;
  tags: string[];
  status: string;
  isPaid: boolean;
  price: number | null;
  grade: string | null;
  downloads: number;
  views: number;
  createdAt: string;
  activity?: ResourceActivity;
}

export default function TutorResourcesScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { openModal } = useLocalSearchParams<{ openModal?: string }>();
  const { data: tutorProfile } = useMyTutorProfile();
  const {
    data: apiResources = [],
    isLoading,
    isFetched,
    refetch,
  } = useResources(
    tutorProfile?.userId ? { uploaderId: tutorProfile.userId } : undefined,
  );

  // True only on the very first load (no cached data yet)
  const isFirstLoad = isLoading && !isFetched;
  const updateMutation = useUpdateResource();
  const uploadResourceMutation = useUploadResource();

  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState<{
    type: "success" | "error";
    title: string;
    message: string;
    onConfirm?: () => void;
  }>({ type: "success", title: "", message: "" });

  const showFeedbackModal = (
    type: "success" | "error",
    title: string,
    message: string,
    onConfirm?: () => void,
  ) => {
    setModalConfig({ type, title, message, onConfirm });
    setModalVisible(true);
  };

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showSubjectDropdown, setShowSubjectDropdown] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [activityResource, setActivityResource] = useState<Resource | null>(
    null,
  );
  const [selectedResource, setSelectedResource] = useState<Resource | null>(
    null,
  );
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_downloadingResourceId, setDownloadingResourceId] = useState<
    string | null
  >(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (openModal === "true") {
      setShowShareModal(true);
    }
  }, [openModal]);

  const [activeViewer, setActiveViewer] = useState<{
    type: "webview" | "pdf" | "video";
    resourceId: string;
    resourceTitle: string;
  } | null>(null);
  const [formTouched, setFormTouched] = useState(false);

  const videoPlayer = useVideoPlayer(null);

  const [newResource, setNewResource] = useState({
    title: "",
    description: "",
    type: "document",
    subject: "",
    grade: "",
    isPaid: false,
    price: "",
    tags: [] as string[],
    uploadedFileName: "",
    uploadedFileUri: "",
    uploadedFileSize: "",
    uploadedFileMimeType: "",
  });

  const [tagInput, setTagInput] = useState("");

  const formErrors = {
    title: !newResource.title.trim() ? "Le titre est requis" : null,
    file: !newResource.uploadedFileUri
      ? "Veuillez sélectionner un fichier"
      : null,
    subject: !newResource.subject ? "Veuillez sélectionner une matière" : null,
    price:
      newResource.isPaid && !newResource.price ? "Le prix est requis" : null,
  };

  const canPublish =
    !formErrors.title &&
    !formErrors.file &&
    !formErrors.subject &&
    !formErrors.price;
  const canDraft = !formErrors.title && !formErrors.file;

  const resetForm = () => {
    setNewResource({
      title: "",
      description: "",
      type: "document",
      subject: "",
      grade: "",
      isPaid: false,
      price: "",
      tags: [],
      uploadedFileName: "",
      uploadedFileUri: "",
      uploadedFileSize: "",
      uploadedFileMimeType: "",
    });
    setTagInput("");
    setFormTouched(false);
  };

  useEffect(() => {
    if (newResource.type === "video" && newResource.uploadedFileUri) {
      videoPlayer.replace(newResource.uploadedFileUri);
    }
  }, [newResource.uploadedFileUri, newResource.type, videoPlayer]);

  const handlePickFile = async () => {
    try {
      const mimeTypes: string[] =
        newResource.type === "interactive"
          ? ["text/html"]
          : newResource.type === "video"
            ? ["video/mp4", "video/quicktime", "video/x-msvideo", "video/webm"]
            : [
                "application/pdf",
                "application/msword",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "application/vnd.ms-powerpoint",
                "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                "text/plain",
              ];
      const result = await DocumentPicker.getDocumentAsync({
        type: mimeTypes,
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const sizeInKB = asset.size ? Math.round(asset.size / 1024) : null;
        const sizeLabel = sizeInKB
          ? sizeInKB >= 1024
            ? `${(sizeInKB / 1024).toFixed(1)} MB`
            : `${sizeInKB} KB`
          : "—";

        setNewResource((prev) => ({
          ...prev,
          uploadedFileName: asset.name,
          uploadedFileUri: asset.uri,
          uploadedFileSize: sizeLabel,
          uploadedFileMimeType: asset.mimeType ?? "",
        }));
      }
    } catch {
      showFeedbackModal(
        "error",
        "Erreur",
        "Impossible d'ouvrir le sélecteur de fichiers.",
      );
    }
  };

  const handleAddResource = async () => {
    setFormTouched(true);
    if (!canPublish) return;

    const normalizedSubject =
      SUBJECT_NORMALIZATION[newResource.subject] ?? newResource.subject;
    const formData = new FormData();
    formData.append("title", newResource.title.trim());
    if (newResource.description?.trim()) {
      formData.append("description", newResource.description.trim());
    }
    formData.append("subject", normalizedSubject);
    formData.append("type", newResource.type);
    formData.append("status", "PUBLISHED");
    if (newResource.isPaid) {
      formData.append("tags", "paid");
      formData.append("tags", `price:${newResource.price}`);
      formData.append("isPaid", "true");
      formData.append(
        "price",
        String(Math.round(parseFloat(newResource.price) * 100)),
      );
    } else {
      formData.append("tags", "free");
      formData.append("isPaid", "false");
    }
    for (const tag of newResource.tags) {
      formData.append("tags", tag);
    }
    if (newResource.grade) {
      formData.append("grade", newResource.grade);
    }

    formData.append("file", {
      uri: newResource.uploadedFileUri,
      name: newResource.uploadedFileName || `resource-${Date.now()}.pdf`,
      type: newResource.uploadedFileMimeType || "application/pdf",
    } as any);

    try {
      setIsUploading(true);
      await uploadResourceMutation.mutateAsync(formData);
      showFeedbackModal(
        "success",
        "Ressource partagée",
        `"${newResource.title}" a été uploadée et publiée.`,
        () => {
          setShowShareModal(false);
          resetForm();
          refetch();
        },
      );
    } catch (error) {
      showFeedbackModal(
        "error",
        "Upload impossible",
        error instanceof Error
          ? error.message
          : "Le serveur a rejeté le fichier.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveDraft = async () => {
    setFormTouched(true);
    if (!canDraft) return;

    const normalizedSubject =
      SUBJECT_NORMALIZATION[newResource.subject] ?? newResource.subject;
    const formData = new FormData();
    formData.append("title", newResource.title.trim());
    if (newResource.description?.trim()) {
      formData.append("description", newResource.description.trim());
    }
    formData.append("subject", normalizedSubject);
    formData.append("type", newResource.type);
    formData.append("status", "DRAFT");
    if (newResource.isPaid) {
      formData.append("tags", "paid");
      formData.append("tags", `price:${newResource.price}`);
      formData.append("isPaid", "true");
      formData.append(
        "price",
        String(Math.round(parseFloat(newResource.price) * 100)),
      );
    } else {
      formData.append("tags", "free");
      formData.append("isPaid", "false");
    }
    for (const tag of newResource.tags) {
      formData.append("tags", tag);
    }
    if (newResource.grade) {
      formData.append("grade", newResource.grade);
    }

    formData.append("file", {
      uri: newResource.uploadedFileUri,
      name: newResource.uploadedFileName || `resource-${Date.now()}.pdf`,
      type: newResource.uploadedFileMimeType || "application/pdf",
    } as any);

    try {
      setIsUploading(true);
      await uploadResourceMutation.mutateAsync(formData);
      showFeedbackModal(
        "success",
        "Brouillon enregistré",
        `"${newResource.title}" a été enregistré en brouillon.`,
        () => {
          setShowShareModal(false);
          refetch();
        },
      );
    } catch (error) {
      showFeedbackModal(
        "error",
        "Erreur",
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer le brouillon.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const tutorSubjects = useMemo(
    () => tutorProfile?.subjects ?? [],
    [tutorProfile],
  );

  const myResources = useMemo(() => {
    return (apiResources as Resource[])
      .filter((r) => r.status !== "ARCHIVED" || statusFilter === "ARCHIVED")
      .map((r) => ({
        ...r,
        studentName: r.tags
          .find((t) => t.startsWith("student:"))
          ?.replace("student:", ""),
      }));
  }, [apiResources, statusFilter]);

  const filteredResources = useMemo(() => {
    return myResources.filter((r: Resource) => {
      const matchesSearch =
        !searchQuery ||
        r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.subject.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
      const matchesSubject =
        subjectFilter === "ALL" || r.subject === subjectFilter;
      return matchesSearch && matchesStatus && matchesSubject;
    });
  }, [myResources, searchQuery, statusFilter, subjectFilter]);

  const stats = useMemo(() => {
    const total = myResources.length;
    const published = myResources.filter(
      (r: Resource) => r.status === "PUBLISHED",
    ).length;
    const drafts = myResources.filter(
      (r: Resource) => r.status === "DRAFT",
    ).length;
    const totalDownloads = myResources.reduce(
      (acc: number, r: Resource) => acc + r.downloads,
      0,
    );
    const totalViews = myResources.reduce(
      (acc: number, r: Resource) => acc + r.views,
      0,
    );
    const paidResources = myResources.filter(
      (r: Resource) => r.isPaid && r.status === "PUBLISHED",
    );
    const estimatedRevenue = paidResources.reduce(
      (acc: number, r: Resource) => {
        const price = r.price ?? 0;
        return acc + price * r.downloads;
      },
      0,
    );

    return {
      total,
      published,
      drafts,
      totalDownloads,
      totalViews,
      estimatedRevenue,
    };
  }, [myResources]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handlePullRefresh = async () => {
    setIsPullRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsPullRefreshing(false);
    }
  };

  const STATUS_OPTIONS = [
    { value: "ALL", label: "Tous les statuts" },
    { value: "PUBLISHED", label: "Publiés" },
    { value: "DRAFT", label: "Brouillons" },
    { value: "ARCHIVED", label: "Archivés" },
  ];

  const subjectOptions = [
    { value: "ALL", label: "Toutes les matières" },
    ...tutorSubjects.map((s: string) => ({
      value: s,
      label: SUBJECT_NORMALIZATION[s] ?? s,
    })),
  ];

  const currentStatusLabel =
    STATUS_OPTIONS.find((o) => o.value === statusFilter)?.label ??
    "Tous les statuts";
  const currentSubjectLabel =
    subjectOptions.find((o) => o.value === subjectFilter)?.label ??
    "Toutes les matières";

  const handleStatusChange = async (newStatus: string) => {
    if (!selectedResource) return;
    setIsUpdating(true);
    try {
      await updateMutation.mutateAsync({
        id: selectedResource.id,
        body: { status: newStatus as "DRAFT" | "PUBLISHED" | "ARCHIVED" },
      });
      setShowStatusModal(false);
      refetch();
      showFeedbackModal("success", "Succès", "Statut mis à jour");
    } catch {
      showFeedbackModal("error", "Erreur", "Impossible de modifier le statut");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDownloadResource = async (resource: Resource) => {
    const resolvedUrl = resolveResourceUrl(resource.fileUrl);
    if (!resolvedUrl) {
      Alert.alert("Erreur", "Aucun fichier associé à cette ressource.");
      return;
    }
    try {
      setDownloadingResourceId(resource.id);
      const safeName = resource.title.replace(/[^a-zA-Z0-9_\-. ]/g, "_");
      const extension = resolvedUrl.split(".").pop()?.split("?")[0] || "bin";
      const fileName = `${safeName}.${extension}`;

      const localFile = new FileSystem.File(FileSystem.Paths.cache, fileName);

      // Remove old cached copy if it exists
      if (localFile.exists) {
        localFile.delete();
      }

      const response = await fetch(resolvedUrl);
      if (!response.ok) {
        Alert.alert(
          "Erreur",
          "Le téléchargement a échoué. Veuillez réessayer.",
        );
        return;
      }

      const blob = await response.blob();
      const arrayBuffer = await blob.arrayBuffer();
      localFile.write(new Uint8Array(arrayBuffer));

      const isSharingAvailable = await Sharing.isAvailableAsync();
      if (isSharingAvailable) {
        await Sharing.shareAsync(localFile.uri, {
          mimeType: blob.type || "application/octet-stream",
          dialogTitle: `Enregistrer ${resource.title}`,
        });
      } else {
        Alert.alert("Succès", "Fichier téléchargé avec succès.");
      }
    } catch (error) {
      console.error("Download error:", error);
      Alert.alert("Erreur", "Une erreur est survenue lors du téléchargement.");
    } finally {
      setDownloadingResourceId(null);
    }
  };

  const renderResourceCard = (resource: Resource) => {
    const TypeIcon = TYPE_ICONS[resource.type] || FileText;
    const typeStyle = TYPE_COLORS[resource.type] || TYPE_COLORS.other;
    const statusStyle =
      STATUS_COLORS[resource.status as keyof typeof STATUS_COLORS] ||
      STATUS_COLORS.DRAFT;

    return (
      <View key={resource.id} style={styles.resourceCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.typeIcon, { backgroundColor: typeStyle.bg }]}>
            <TypeIcon size={20} color={typeStyle.color} />
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {resource.title}
            </Text>
            <View style={styles.cardMeta}>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: statusStyle.bg },
                ]}
              >
                <Text style={[styles.statusText, { color: statusStyle.text }]}>
                  {statusStyle.label}
                </Text>
              </View>
              <Text style={styles.cardDate}>
                {new Date(resource.createdAt).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "short",
                })}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.cardDetails}>
          <View style={styles.subjectBadge}>
            <Text style={styles.subjectText}>
              {SUBJECT_NORMALIZATION[resource.subject] ?? resource.subject}
            </Text>
          </View>
          {resource.isPaid && (
            <View style={styles.priceBadge}>
              <Lock size={10} color="#6366F1" />
              <Text style={styles.priceText}>
                {(resource.price ?? 0) / 100}€
              </Text>
            </View>
          )}
          {!resource.isPaid && (
            <View style={[styles.priceBadge, styles.freeBadge]}>
              <Unlock size={10} color="#10B981" />
              <Text style={[styles.priceText, styles.freeText]}>Gratuit</Text>
            </View>
          )}
        </View>

        <View style={styles.cardStats}>
          <View style={styles.statItem}>
            <Eye size={14} color="#64748B" />
            <Text style={styles.statValue}>{resource.views}</Text>
            <Text style={styles.statLabel}>vues</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Download size={14} color="#64748B" />
            <Text style={styles.statValue}>{resource.downloads}</Text>
            <Text style={styles.statLabel}>téléch.</Text>
          </View>
          {resource.isPaid && (
            <>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {(((resource.price ?? 0) * resource.downloads) / 100).toFixed(
                    2,
                  )}
                  €
                </Text>
                <Text style={styles.statLabel}>revenu</Text>
              </View>
            </>
          )}
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => {
              const t = resource.type;
              if (t === "interactive") {
                setActiveViewer({
                  type: "webview",
                  resourceId: resource.id,
                  resourceTitle: resource.title,
                });
              } else if (t === "document") {
                setActiveViewer({
                  type: "pdf",
                  resourceId: resource.id,
                  resourceTitle: resource.title,
                });
              } else if (t === "video") {
                setActiveViewer({
                  type: "video",
                  resourceId: resource.id,
                  resourceTitle: resource.title,
                });
              } else {
                handleDownloadResource(resource);
              }
            }}
          >
            <Eye size={16} color="#10B981" />
            <Text style={[styles.actionText, { color: "#10B981" }]}>
              Ouvrir
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => {
              setActivityResource(resource);
              setShowActivityModal(true);
            }}
          >
            <BarChart2 size={16} color="#6366F1" />
            <Text style={[styles.actionText, { color: "#6366F1" }]}>
              Activité
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => {
              setSelectedResource(resource);
              setShowStatusModal(true);
            }}
          >
            <ArrowUpDown size={16} color="#F59E0B" />
            <Text style={[styles.actionText, { color: "#F59E0B" }]}>
              Statut
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={handlePullRefresh}
            tintColor="#6366F1"
            colors={["#6366F1"]}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.headerLabel}>MES RESSOURCES</Text>
            <Text style={styles.headerTitle}>Gestionnaire</Text>
          </View>
        </View>

        {/* ── Stats grid ── */}
        <View style={styles.statsGrid}>
          {isFirstLoad ? (
            <>
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </>
          ) : (
            <>
              <View style={[styles.statCard, styles.statCardPrimary]}>
                <BookOpen size={24} color="#6366F1" />
                <Text style={styles.statNumber}>{stats.total}</Text>
                <Text style={styles.statLabel}>Total</Text>
              </View>
              <View style={styles.statCard}>
                <Check size={24} color="#10B981" />
                <Text style={[styles.statNumber, { color: "#10B981" }]}>
                  {stats.published}
                </Text>
                <Text style={styles.statLabel}>Publiés</Text>
              </View>
              <View style={styles.statCard}>
                <FileText size={24} color="#F59E0B" />
                <Text style={[styles.statNumber, { color: "#F59E0B" }]}>
                  {stats.drafts}
                </Text>
                <Text style={styles.statLabel}>Brouillons</Text>
              </View>
              <View style={styles.statCard}>
                <Download size={24} color="#6366F1" />
                <Text style={[styles.statNumber, { color: "#6366F1" }]}>
                  {stats.totalDownloads}
                </Text>
                <Text style={styles.statLabel}>Télécharg.</Text>
              </View>
            </>
          )}
        </View>

        {!isFirstLoad && stats.estimatedRevenue > 0 && (
          <View style={styles.revenueCard}>
            <View style={styles.revenueInfo}>
              <Text style={styles.revenueLabel}>Revenu estimé</Text>
              <Text style={styles.revenueValue}>
                {(stats.estimatedRevenue / 100).toFixed(2)}€
              </Text>
            </View>
            <Text style={styles.revenueSub}>
              Basé sur {stats.totalDownloads} téléchargements
            </Text>
          </View>
        )}

        <View style={styles.filterSection}>
          {/* Action bar: add + refresh */}
          <View style={styles.bottomActionBar}>
            <TouchableOpacity
              style={styles.addResourceBtn}
              onPress={() => setShowShareModal(true)}
            >
              <Plus size={18} color="white" />
              <Text style={styles.addResourceBtnText}>
                Ajouter une ressource
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.refreshBtn,
                isRefreshing && styles.refreshBtnLoading,
              ]}
              onPress={handleRefresh}
              disabled={isRefreshing || isFirstLoad}
            >
              {isRefreshing ? (
                <ActivityIndicator size="small" color="#6366F1" />
              ) : (
                <RefreshCcw size={18} color="#6366F1" />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.searchBox}>
            <Search size={18} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#94A3B8"
              editable={!isFirstLoad}
            />
          </View>

          <View style={styles.filterDropdownRow}>
            {/* Status dropdown */}
            <TouchableOpacity
              style={[
                styles.filterDropdown,
                statusFilter !== "ALL" && styles.filterDropdownActive,
                isFirstLoad && styles.filterDropdownDisabled,
              ]}
              onPress={() => !isFirstLoad && setShowStatusDropdown(true)}
              disabled={isFirstLoad}
            >
              <Text
                style={[
                  styles.filterDropdownText,
                  statusFilter !== "ALL" && styles.filterDropdownTextActive,
                ]}
                numberOfLines={1}
              >
                {currentStatusLabel}
              </Text>
              <Text
                style={[
                  styles.filterDropdownCaret,
                  statusFilter !== "ALL" && styles.filterDropdownTextActive,
                ]}
              >
                ▾
              </Text>
            </TouchableOpacity>

            {/* Subject dropdown */}
            {tutorSubjects.length > 0 && (
              <TouchableOpacity
                style={[
                  styles.filterDropdown,
                  subjectFilter !== "ALL" && styles.filterDropdownActive,
                  isFirstLoad && styles.filterDropdownDisabled,
                ]}
                onPress={() => !isFirstLoad && setShowSubjectDropdown(true)}
                disabled={isFirstLoad}
              >
                <Text
                  style={[
                    styles.filterDropdownText,
                    subjectFilter !== "ALL" && styles.filterDropdownTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {currentSubjectLabel}
                </Text>
                <Text
                  style={[
                    styles.filterDropdownCaret,
                    subjectFilter !== "ALL" && styles.filterDropdownTextActive,
                  ]}
                >
                  ▾
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ── Resource list / skeleton ── */}
        <View style={styles.resourcesList}>
          {isFirstLoad ? (
            <>
              <ResourceCardSkeleton />
              <ResourceCardSkeleton />
              <ResourceCardSkeleton />
            </>
          ) : filteredResources.length === 0 ? (
            <View style={styles.emptyState}>
              <BookOpen size={48} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>Aucune ressource</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery ||
                statusFilter !== "ALL" ||
                subjectFilter !== "ALL"
                  ? "Essayez avec d'autres filtres"
                  : "Créez votre première ressource"}
              </Text>
            </View>
          ) : (
            filteredResources.map(renderResourceCard)
          )}
        </View>
      </ScrollView>

      {/* Status filter dropdown modal */}
      <Modal visible={showStatusDropdown} transparent animationType="fade">
        <Pressable
          style={styles.dropdownOverlay}
          onPress={() => setShowStatusDropdown(false)}
        >
          <View style={styles.dropdownSheet}>
            <View style={styles.dropdownHeader}>
              <Text style={styles.dropdownTitle}>Statut</Text>
              <TouchableOpacity onPress={() => setShowStatusDropdown(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            {STATUS_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.dropdownOption,
                  statusFilter === opt.value && styles.dropdownOptionActive,
                ]}
                onPress={() => {
                  setStatusFilter(opt.value);
                  setShowStatusDropdown(false);
                }}
              >
                <Text
                  style={[
                    styles.dropdownOptionText,
                    statusFilter === opt.value &&
                      styles.dropdownOptionTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
                {statusFilter === opt.value && (
                  <Check size={16} color="#6366F1" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Subject filter dropdown modal */}
      <Modal visible={showSubjectDropdown} transparent animationType="fade">
        <Pressable
          style={styles.dropdownOverlay}
          onPress={() => setShowSubjectDropdown(false)}
        >
          <View style={styles.dropdownSheet}>
            <View style={styles.dropdownHeader}>
              <Text style={styles.dropdownTitle}>Matière</Text>
              <TouchableOpacity onPress={() => setShowSubjectDropdown(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            {subjectOptions.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.dropdownOption,
                  subjectFilter === opt.value && styles.dropdownOptionActive,
                ]}
                onPress={() => {
                  setSubjectFilter(opt.value);
                  setShowSubjectDropdown(false);
                }}
              >
                <Text
                  style={[
                    styles.dropdownOptionText,
                    subjectFilter === opt.value &&
                      styles.dropdownOptionTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
                {subjectFilter === opt.value && (
                  <Check size={16} color="#6366F1" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal visible={showStatusModal} transparent animationType="fade">
        <View style={styles.centeredModalOverlay}>
          <View style={styles.statusModal}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitleText}>Changer le statut</Text>
              <TouchableOpacity
                onPress={() => setShowStatusModal(false)}
                disabled={isUpdating}
              >
                <X size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitleText}>
              {selectedResource?.title}
            </Text>

            {isUpdating ? (
              <View style={styles.statusLoadingContainer}>
                <ActivityIndicator size="large" color="#6366F1" />
                <Text style={styles.statusLoadingText}>
                  Mise à jour en cours…
                </Text>
              </View>
            ) : (
              <View style={styles.statusOptions}>
                <TouchableOpacity
                  style={[
                    styles.statusOption,
                    selectedResource?.status === "PUBLISHED" &&
                      styles.statusOptionActive,
                  ]}
                  onPress={() => handleStatusChange("PUBLISHED")}
                  disabled={isUpdating}
                >
                  <Check
                    size={18}
                    color={
                      selectedResource?.status === "PUBLISHED"
                        ? "white"
                        : "#166534"
                    }
                  />
                  <Text
                    style={[
                      styles.statusOptionText,
                      selectedResource?.status === "PUBLISHED" && {
                        color: "white",
                      },
                    ]}
                  >
                    Publié
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.statusOption,
                    selectedResource?.status === "DRAFT" &&
                      styles.statusOptionActive,
                  ]}
                  onPress={() => handleStatusChange("DRAFT")}
                  disabled={isUpdating}
                >
                  <FileText
                    size={18}
                    color={
                      selectedResource?.status === "DRAFT" ? "white" : "#92400E"
                    }
                  />
                  <Text
                    style={[
                      styles.statusOptionText,
                      selectedResource?.status === "DRAFT" && {
                        color: "white",
                      },
                    ]}
                  >
                    Brouillon
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.statusOption,
                    styles.statusOptionDanger,
                    selectedResource?.status === "ARCHIVED" &&
                      styles.statusOptionActive,
                  ]}
                  onPress={() => handleStatusChange("ARCHIVED")}
                  disabled={isUpdating}
                >
                  <Archive
                    size={18}
                    color={
                      selectedResource?.status === "ARCHIVED"
                        ? "white"
                        : "#991B1B"
                    }
                  />
                  <Text
                    style={[
                      styles.statusOptionText,
                      styles.statusOptionTextDanger,
                      selectedResource?.status === "ARCHIVED" && {
                        color: "white",
                      },
                    ]}
                  >
                    Archivé
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showShareModal} animationType="slide" transparent={true}>
        <View style={styles.bottomSheetOverlay}>
          <KeyboardAvoidingView
            style={{ width: "100%" }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View style={styles.shareModalContent}>
              {/* Header */}
              <View style={styles.modalHeaderRow}>
                <View>
                  <Text style={styles.modalTitleText}>Nouvelle ressource</Text>
                  <Text style={styles.modalHeaderSubtitle}>
                    Téléchargez une ressource d&apos;apprentissage
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => {
                    resetForm();
                    setShowShareModal(false);
                  }}
                >
                  <X size={18} color="#64748B" />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={{ flex: 1 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 30 }}
              >
                {/* ── Type selector ── */}
                <Text style={styles.inputLabelField}>Type de ressource</Text>
                <View style={styles.typeCardRow}>
                  {(
                    [
                      {
                        type: "document",
                        Icon: FileText,
                        label: "Document",
                        hint: "PDF, Word…",
                        color: "#6366F1",
                        bg: "#EEF2FF",
                      },
                      {
                        type: "video",
                        Icon: Video,
                        label: "Vidéo",
                        hint: "MP4, MOV…",
                        color: "#16A34A",
                        bg: "#F0FDF4",
                      },
                      {
                        type: "interactive",
                        Icon: Globe,
                        label: "Interactive",
                        hint: "HTML",
                        color: "#00838F",
                        bg: "#E0F7FA",
                      },
                    ] as const
                  ).map(({ type, Icon, label, hint, color, bg }) => {
                    const isSelected = newResource.type === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        style={[
                          styles.typeCard,
                          isSelected && {
                            borderColor: color,
                            backgroundColor: bg,
                          },
                        ]}
                        onPress={() => {
                          if (newResource.type !== type) {
                            setNewResource((prev) => ({
                              ...prev,
                              type,
                              uploadedFileName: "",
                              uploadedFileUri: "",
                              uploadedFileSize: "",
                              uploadedFileMimeType: "",
                            }));
                          }
                        }}
                      >
                        <View
                          style={[
                            styles.typeCardIcon,
                            {
                              backgroundColor: isSelected
                                ? color + "28"
                                : colors.surfaceTertiary,
                            },
                          ]}
                        >
                          <Icon
                            size={18}
                            color={isSelected ? color : "#64748B"}
                          />
                        </View>
                        <Text
                          style={[
                            styles.typeCardLabel,
                            isSelected && { color },
                          ]}
                        >
                          {label}
                        </Text>
                        <Text style={styles.typeCardHint}>{hint}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* ── File upload zone ── */}
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.inputLabelField}>Fichier</Text>
                  <Text style={styles.requiredStar}>*</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.uploadZoneField,
                    newResource.uploadedFileUri
                      ? {
                          borderStyle: "solid",
                          borderColor:
                            newResource.type === "video"
                              ? "#16A34A"
                              : newResource.type === "interactive"
                                ? "#00838F"
                                : "#6366F1",
                          backgroundColor:
                            newResource.type === "video"
                              ? "#F0FDF4"
                              : newResource.type === "interactive"
                                ? "#E0F7FA"
                                : "#EEF2FF",
                        }
                      : formTouched && formErrors.file
                        ? {
                            borderColor: "#EF4444",
                            borderStyle: "solid",
                            backgroundColor: "#FEF2F2",
                          }
                        : {},
                  ]}
                  onPress={handlePickFile}
                >
                  {newResource.uploadedFileName ? (
                    <View style={styles.uploadedFileRow}>
                      {newResource.type === "video" ? (
                        <Video size={18} color="#16A34A" />
                      ) : newResource.type === "interactive" ? (
                        <Globe size={18} color="#00838F" />
                      ) : (
                        <FileText size={18} color="#6366F1" />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text
                          style={styles.uploadedFileNameText}
                          numberOfLines={1}
                        >
                          {newResource.uploadedFileName}
                        </Text>
                        {newResource.uploadedFileSize ? (
                          <Text style={styles.uploadedFileSizeText}>
                            {newResource.uploadedFileSize}
                          </Text>
                        ) : null}
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          setNewResource((prev) => ({
                            ...prev,
                            uploadedFileName: "",
                            uploadedFileUri: "",
                            uploadedFileSize: "",
                            uploadedFileMimeType: "",
                          }))
                        }
                      >
                        <X size={16} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <>
                      <Upload size={22} color="#6366F1" />
                      <Text style={styles.uploadLabelText}>
                        Appuyez pour sélectionner
                      </Text>
                      <Text style={styles.uploadSubText}>
                        {newResource.type === "video"
                          ? "MP4, MOV, AVI · max 75 MB"
                          : newResource.type === "interactive"
                            ? "HTML uniquement · max 75 MB"
                            : "PDF, DOC, DOCX, PPT · max 75 MB"}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Video preview */}
                {newResource.type === "video" && newResource.uploadedFileUri ? (
                  <View style={styles.videoPreviewContainer}>
                    <VideoView
                      player={videoPlayer}
                      style={styles.videoPreview}
                      contentFit="contain"
                      nativeControls
                    />
                  </View>
                ) : null}

                {/* PDF ready card */}
                {newResource.type === "document" &&
                newResource.uploadedFileMimeType === "application/pdf" &&
                newResource.uploadedFileUri ? (
                  <View style={styles.pdfReadyCard}>
                    <FileText size={20} color="#6366F1" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pdfReadyTitle}>
                        Document sélectionné
                      </Text>
                      <Text style={styles.pdfReadySubtitle} numberOfLines={1}>
                        {newResource.uploadedFileName}
                      </Text>
                    </View>
                    <View style={styles.pdfReadyBadge}>
                      <Text style={styles.pdfReadyBadgeText}>PDF</Text>
                    </View>
                  </View>
                ) : null}

                {/* ── Title ── */}
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.inputLabelField}>Titre</Text>
                  <Text style={styles.requiredStar}>*</Text>
                </View>
                <TextInput
                  style={[
                    styles.inputField,
                    formTouched && formErrors.title
                      ? styles.inputFieldError
                      : null,
                  ]}
                  placeholder="Ex: Introduction au Graphic Design"
                  value={newResource.title}
                  onChangeText={(t) =>
                    setNewResource((prev) => ({ ...prev, title: t }))
                  }
                  placeholderTextColor="#94A3B8"
                />
                {formTouched && formErrors.title ? (
                  <Text style={styles.fieldError}>{formErrors.title}</Text>
                ) : null}

                {/* ── Description ── */}
                <Text style={styles.inputLabelField}>Description</Text>
                <TextInput
                  style={[styles.inputField, styles.inputFieldMultiline]}
                  placeholder="Brève description de cette ressource"
                  value={newResource.description}
                  onChangeText={(t) =>
                    setNewResource((prev) => ({ ...prev, description: t }))
                  }
                  placeholderTextColor="#94A3B8"
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />

                {/* ── Subject ── */}
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.inputLabelField}>Matière</Text>
                  <Text style={styles.requiredStar}>*</Text>
                </View>
                <View style={styles.chipsRow}>
                  {tutorSubjects.length === 0 ? (
                    <Text style={{ color: "#EF4444", fontSize: 12 }}>
                      Aucune matière assignée
                    </Text>
                  ) : (
                    tutorSubjects.map((subject) => (
                      <TouchableOpacity
                        key={subject}
                        style={[
                          styles.chip,
                          newResource.subject === subject && styles.chipActive,
                          formTouched &&
                          formErrors.subject &&
                          !newResource.subject
                            ? styles.chipError
                            : null,
                        ]}
                        onPress={() =>
                          setNewResource((prev) => ({ ...prev, subject }))
                        }
                      >
                        <Text
                          style={[
                            styles.chipText,
                            newResource.subject === subject &&
                              styles.chipTextActive,
                          ]}
                        >
                          {SUBJECT_NORMALIZATION[subject] ?? subject}
                        </Text>
                        {newResource.subject === subject && (
                          <Check size={14} color="white" />
                        )}
                      </TouchableOpacity>
                    ))
                  )}
                </View>
                {formTouched && formErrors.subject ? (
                  <Text style={styles.fieldError}>{formErrors.subject}</Text>
                ) : null}

                {/* ── Grade ── */}
                <Text style={styles.inputLabelField}>Niveau (optionnel)</Text>
                <View style={styles.chipsRow}>
                  {[
                    "Maternelle",
                    "CP",
                    "CE1",
                    "CE2",
                    "CM1",
                    "CM2",
                    "6ème",
                    "5ème",
                    "4ème",
                    "3ème",
                  ].map((grade) => (
                    <TouchableOpacity
                      key={grade}
                      style={[
                        styles.chip,
                        newResource.grade === grade && styles.chipActive,
                      ]}
                      onPress={() =>
                        setNewResource((prev) => ({
                          ...prev,
                          grade: prev.grade === grade ? "" : grade,
                        }))
                      }
                    >
                      <Text
                        style={[
                          styles.chipText,
                          newResource.grade === grade && styles.chipTextActive,
                        ]}
                      >
                        {grade}
                      </Text>
                      {newResource.grade === grade && (
                        <Check size={14} color="white" />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>

                {/* ── Tags ── */}

                <Text style={styles.inputLabelField}>Tags</Text>
                <View style={styles.tagsInputContainer}>
                  {newResource.tags.map((tag, i) => (
                    <View key={`${tag}-${i}`} style={styles.tagChip}>
                      <Text style={styles.tagChipText}>{tag}</Text>
                      <TouchableOpacity
                        onPress={() =>
                          setNewResource((prev) => ({
                            ...prev,
                            tags: prev.tags.filter((_, idx) => idx !== i),
                          }))
                        }
                      >
                        <X size={10} color="#6366F1" />
                      </TouchableOpacity>
                    </View>
                  ))}
                  {newResource.tags.length < 15 && (
                    <TextInput
                      style={styles.tagInputInline}
                      placeholder={
                        newResource.tags.length === 0 ? "Ajouter un tag…" : ""
                      }
                      value={tagInput}
                      onChangeText={setTagInput}
                      onSubmitEditing={() => {
                        const tag = tagInput.trim();
                        if (tag && !newResource.tags.includes(tag)) {
                          setNewResource((prev) => ({
                            ...prev,
                            tags: [...prev.tags, tag],
                          }));
                        }
                        setTagInput("");
                      }}
                      onKeyPress={({ nativeEvent }) => {
                        if (
                          nativeEvent.key === "Backspace" &&
                          tagInput === "" &&
                          newResource.tags.length > 0
                        ) {
                          setNewResource((prev) => ({
                            ...prev,
                            tags: prev.tags.slice(0, -1),
                          }));
                        }
                      }}
                      blurOnSubmit={false}
                      returnKeyType="done"
                      placeholderTextColor="#94A3B8"
                    />
                  )}
                  {newResource.tags.length >= 15 && (
                    <Text style={{ fontSize: 10, color: "#94A3B8" }}>
                      Max 15 tags
                    </Text>
                  )}
                </View>

                {/* ── Access ── */}
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.inputLabelField}>Accès</Text>
                </View>
                <View style={styles.chipsRow}>
                  <TouchableOpacity
                    style={[
                      styles.accessChip,
                      !newResource.isPaid && styles.accessChipActiveGreen,
                    ]}
                    onPress={() =>
                      setNewResource((prev) => ({
                        ...prev,
                        isPaid: false,
                        price: "",
                      }))
                    }
                  >
                    <Unlock
                      size={14}
                      color={!newResource.isPaid ? "white" : "#64748B"}
                    />
                    <Text
                      style={[
                        styles.accessChipText,
                        !newResource.isPaid && styles.accessChipTextActive,
                      ]}
                    >
                      Gratuit
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.accessChip,
                      newResource.isPaid && styles.accessChipActivePurple,
                    ]}
                    onPress={() =>
                      setNewResource((prev) => ({ ...prev, isPaid: true }))
                    }
                  >
                    <Lock
                      size={14}
                      color={newResource.isPaid ? "white" : "#64748B"}
                    />
                    <Text
                      style={[
                        styles.accessChipText,
                        newResource.isPaid && styles.accessChipTextActive,
                      ]}
                    >
                      Payant
                    </Text>
                  </TouchableOpacity>
                </View>

                {newResource.isPaid && (
                  <>
                    <View style={styles.fieldLabelRow}>
                      <Text style={styles.inputLabelField}>Prix (€)</Text>
                      <Text style={styles.requiredStar}>*</Text>
                    </View>
                    <View
                      style={[
                        styles.priceRowField,
                        formTouched && formErrors.price
                          ? { borderColor: "#EF4444" }
                          : null,
                      ]}
                    >
                      <Text style={styles.priceSymbolText}>€</Text>
                      <TextInput
                        style={styles.priceInputField}
                        placeholder="ex: 4.99"
                        keyboardType="decimal-pad"
                        value={newResource.price}
                        onChangeText={(t) =>
                          setNewResource((prev) => ({ ...prev, price: t }))
                        }
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                    {formTouched && formErrors.price ? (
                      <Text style={styles.fieldError}>{formErrors.price}</Text>
                    ) : null}
                  </>
                )}

                {/* ── Submit buttons ── */}
                <View style={styles.buttonsRow}>
                  <TouchableOpacity
                    style={[
                      styles.submitBtnField,
                      styles.draftBtnField,
                      (!canDraft && formTouched) || isUploading
                        ? { opacity: 0.5 }
                        : null,
                    ]}
                    onPress={handleSaveDraft}
                    disabled={isUploading}
                  >
                    <Text style={styles.draftBtnTextField}>
                      {isUploading ? "…" : "Brouillon"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.submitBtnField,
                      styles.publishBtnField,
                      (!canPublish && formTouched) || isUploading
                        ? { opacity: 0.5 }
                        : null,
                    ]}
                    onPress={handleAddResource}
                    disabled={isUploading}
                  >
                    <Text style={styles.submitBtnTextField}>
                      {isUploading ? "Publication…" : "Publier"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Activity Modal */}
      <ActivityModal
        resource={activityResource}
        visible={showActivityModal}
        onClose={() => {
          setShowActivityModal(false);
          setActivityResource(null);
        }}
      />

      {/* Feedback Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable
          style={styles.feedbackModalOverlay}
          onPress={() => setModalVisible(false)}
        >
          <Pressable
            style={styles.feedbackModalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View
              style={[
                styles.feedbackModalIcon,
                modalConfig.type === "success"
                  ? styles.feedbackModalIconSuccess
                  : styles.feedbackModalIconError,
              ]}
            >
              {modalConfig.type === "success" ? (
                <CheckCircle size={32} color="#10B981" />
              ) : (
                <AlertCircle size={32} color="#EF4444" />
              )}
            </View>

            <Text style={styles.feedbackModalTitle}>{modalConfig.title}</Text>
            <Text style={styles.feedbackModalMessage}>
              {modalConfig.message}
            </Text>

            <TouchableOpacity
              style={[
                styles.feedbackModalBtn,
                modalConfig.type === "success"
                  ? styles.feedbackModalBtnSuccess
                  : styles.feedbackModalBtnError,
              ]}
              onPress={() => {
                setModalVisible(false);
                modalConfig.onConfirm?.();
              }}
            >
              <Text style={styles.feedbackModalBtnText}>
                {modalConfig.type === "success" ? "Super !" : "OK"}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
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
      {activeViewer?.type === "webview" && (
        <WebViewViewer
          visible
          resourceId={activeViewer.resourceId}
          resourceTitle={activeViewer.resourceTitle}
          onClose={() => setActiveViewer(null)}
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
    },
    header: {
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 16,
    },
    headerLabel: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.accent,
      letterSpacing: 2,
    },
    headerTitle: {
      fontSize: 28,
      fontWeight: "bold",
      color: colors.textPrimary,
      marginTop: 4,
    },
    statsGrid: {
      flexDirection: "row",
      paddingHorizontal: 16,
      gap: 10,
      marginBottom: 16,
    },
    statCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 14,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    statCardPrimary: {
      backgroundColor: colors.accentLight,
      borderColor: colors.accent,
    },
    statNumber: {
      fontSize: 22,
      fontWeight: "bold",
      color: colors.textPrimary,
      marginTop: 8,
    },
    statLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    revenueCard: {
      marginHorizontal: 20,
      backgroundColor: "#10B981",
      borderRadius: 16,
      padding: 16,
      marginBottom: 16,
    },
    revenueInfo: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    revenueLabel: {
      fontSize: 14,
      color: "white",
      opacity: 0.9,
    },
    revenueValue: {
      fontSize: 24,
      fontWeight: "bold",
      color: "white",
    },
    revenueSub: {
      fontSize: 12,
      color: "white",
      opacity: 0.8,
      marginTop: 4,
    },
    filterSection: {
      paddingHorizontal: 20,
      marginBottom: 16,
    },
    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
    },
    searchInput: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 10,
      fontSize: 15,
      color: colors.textPrimary,
    },
    filterRow: {
      marginBottom: 8,
    },
    filterChip: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 20,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      marginRight: 8,
    },
    filterChipSmall: {
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    filterChipActive: {
      backgroundColor: colors.accentLight,
      borderColor: colors.accent,
    },
    filterChipText: {
      fontSize: 13,
      fontWeight: "500",
      color: colors.textSecondary,
    },
    filterChipTextSmall: {
      fontSize: 12,
    },
    filterChipTextActive: {
      color: colors.accent,
    },
    filterDropdownRow: {
      flexDirection: "row",
      gap: 10,
      marginTop: 4,
    },
    filterDropdown: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
      gap: 6,
    },
    filterDropdownActive: {
      backgroundColor: colors.accentLight,
      borderColor: colors.accent,
    },
    filterDropdownText: {
      flex: 1,
      fontSize: 13,
      fontWeight: "500",
      color: colors.textSecondary,
    },
    filterDropdownTextActive: {
      color: colors.accent,
    },
    filterDropdownCaret: {
      fontSize: 12,
      color: colors.textMuted,
    },
    bottomActionBar: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 12,
    },
    addResourceBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.accent,
      borderRadius: 14,
      paddingVertical: 14,
    },
    addResourceBtnText: {
      fontSize: 15,
      fontWeight: "700",
      color: "white",
    },
    refreshBtn: {
      width: 50,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accentLight,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "#C7D2FE",
    },
    refreshBtnLoading: {
      opacity: 0.7,
    },
    filterDropdownDisabled: {
      opacity: 0.5,
    },
    dropdownOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.35)",
      justifyContent: "flex-end",
    },
    dropdownSheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingBottom: 32,
      paddingTop: 8,
    },
    dropdownHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
      marginBottom: 4,
    },
    dropdownTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    dropdownOption: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 14,
    },
    dropdownOptionActive: {
      backgroundColor: "#F5F3FF",
    },
    dropdownOptionText: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.textSecondary,
    },
    dropdownOptionTextActive: {
      color: colors.accent,
      fontWeight: "700",
    },
    resourcesList: {
      paddingHorizontal: 20,
      paddingBottom: 100,
    },
    resourceCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
    },
    typeIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    cardInfo: {
      flex: 1,
      marginLeft: 12,
    },
    cardTitle: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    cardMeta: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 4,
      gap: 8,
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
    },
    statusText: {
      fontSize: 10,
      fontWeight: "700",
    },
    cardDate: {
      fontSize: 12,
      color: colors.textMuted,
    },
    moreBtn: {
      padding: 4,
    },
    cardDetails: {
      flexDirection: "row",
      marginTop: 12,
      gap: 8,
    },
    subjectBadge: {
      backgroundColor: colors.surfaceTertiary,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
    },
    subjectText: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    priceBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.accentLight,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
      gap: 4,
    },
    freeBadge: {
      backgroundColor: "#DCFCE7",
    },
    priceText: {
      fontSize: 12,
      color: colors.accent,
      fontWeight: "600",
    },
    freeText: {
      color: "#10B981",
    },
    cardStats: {
      flexDirection: "row",
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceTertiary,
    },

    statItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    statValue: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    statDivider: {
      width: 1,
      height: 16,
      backgroundColor: colors.border,
      marginHorizontal: 12,
    },
    cardActions: {
      flexDirection: "row",
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceTertiary,
      gap: 8,
    },
    actionBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
    },
    actionText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.accent,
    },
    emptyState: {
      alignItems: "center",
      paddingVertical: 60,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: "600",
      color: colors.textSecondary,
      marginTop: 16,
    },
    emptySubtitle: {
      fontSize: 14,
      color: colors.textMuted,
      marginTop: 8,
      textAlign: "center",
    },
    centeredModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    bottomSheetOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    statusModal: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 24,
      width: "85%",
      maxWidth: 340,
    },
    statusLoadingContainer: {
      alignItems: "center",
      paddingVertical: 24,
      gap: 12,
    },
    statusLoadingText: {
      fontSize: 14,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: "bold",
      color: colors.textPrimary,
    },
    modalSubtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      marginBottom: 20,
    },
    statusOptions: {
      gap: 10,
    },
    statusOption: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    statusOptionActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    statusOptionDanger: {
      borderColor: "#FEE2E2",
    },
    statusOptionText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    statusOptionTextDanger: {
      color: "#991B1B",
    },
    shareButton: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
    },
    shareModalContent: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      padding: 24,
      height: "92%",
    },
    modalHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 20,
    },
    modalTitleText: {
      fontSize: 20,
      fontWeight: "bold",
      color: colors.textPrimary,
    },
    modalSubtitleText: {
      fontSize: 14,
      color: colors.textSecondary,
      marginBottom: 20,
    },
    inputLabelField: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 10,
      marginTop: 12,
    },
    inputField: {
      backgroundColor: colors.surfaceSecondary,
      padding: 16,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      fontSize: 15,
      color: colors.textPrimary,
    },
    uploadZoneField: {
      borderWidth: 2,
      borderColor: "#E0E7FF",
      borderStyle: "dashed",
      borderRadius: 14,
      padding: 20,
      alignItems: "center",
      backgroundColor: "#F5F7FF",
    },
    uploadedFileRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      width: "100%",
    },
    uploadedFileNameText: {
      fontSize: 13,
      color: colors.textPrimary,
      fontWeight: "600",
    },
    uploadedFileSizeText: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 2,
    },
    uploadLabelText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.accent,
      marginTop: 6,
    },
    uploadSubText: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
    fieldLabelRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 3,
    },
    requiredStar: {
      fontSize: 13,
      color: "#EF4444",
      fontWeight: "700" as const,
      marginBottom: 10,
      marginTop: 12,
    },
    fieldError: {
      fontSize: 11,
      color: "#EF4444",
      marginTop: 4,
      marginLeft: 2,
    },
    inputFieldError: {
      borderColor: "#EF4444",
      backgroundColor: "#FEF2F2",
    },
    chipError: {
      borderColor: "#FCA5A5",
      backgroundColor: "#FEF2F2",
    },
    modalHeaderSubtitle: {
      fontSize: 13,
      color: colors.textMuted,
      marginTop: 2,
    },
    modalCloseBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    inputFieldMultiline: {
      minHeight: 80,
      paddingTop: 12,
    },
    typeCardRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 8,
    },
    typeCard: {
      flex: 1,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 12,
      alignItems: "flex-start",
      backgroundColor: colors.surface,
      gap: 6,
    },
    typeCardIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    typeCardLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    typeCardHint: {
      fontSize: 10,
      color: colors.textMuted,
    },
    videoPreviewContainer: {
      marginTop: 10,
      borderRadius: 14,
      overflow: "hidden",
      backgroundColor: "#000",
      height: 200,
    },
    videoPreview: {
      width: "100%",
      height: "100%",
    },
    pdfReadyCard: {
      marginTop: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "#C7D2FE",
      backgroundColor: "#EEF2FF",
      padding: 14,
    },
    pdfReadyTitle: {
      fontSize: 13,
      fontWeight: "600",
      color: "#4338CA",
    },
    pdfReadySubtitle: {
      fontSize: 11,
      color: "#6366F1",
      marginTop: 2,
    },
    pdfReadyBadge: {
      backgroundColor: "#6366F1",
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    pdfReadyBadgeText: {
      fontSize: 10,
      fontWeight: "700",
      color: "white",
    },
    tagsInputContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      paddingHorizontal: 12,
      paddingVertical: 10,
      minHeight: 44,
    },
    tagChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#EEF2FF",
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    tagChipText: {
      fontSize: 12,
      fontWeight: "600",
      color: "#4338CA",
    },
    tagInputInline: {
      fontSize: 13,
      color: colors.textPrimary,
      minWidth: 100,
      flex: 1,
      paddingVertical: 2,
    },
    chipsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 8,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      padding: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 8,
    },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
    chipText: { fontSize: 13, fontWeight: "600", color: colors.textPrimary },
    chipTextActive: { color: "white" },
    miniAvatarImg: { width: 24, height: 24, borderRadius: 12 },
    formatChip: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    formatChipActive: {
      backgroundColor: colors.textPrimary,
      borderColor: colors.textPrimary,
    },
    formatChipText: { color: colors.textSecondary, fontWeight: "600" },
    formatChipTextActive: { color: "white" },
    accessChip: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    accessChipActiveGreen: {
      backgroundColor: "#10B981",
      borderColor: "#10B981",
    },
    accessChipActivePurple: {
      backgroundColor: "#6366F1",
      borderColor: "#6366F1",
    },
    accessChipText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    accessChipTextActive: { color: "white" },
    priceRowField: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      paddingHorizontal: 14,
      marginTop: 12,
    },
    priceSymbolText: {
      fontSize: 18,
      color: colors.textSecondary,
      marginRight: 8,
    },
    priceInputField: {
      flex: 1,
      fontSize: 16,
      paddingVertical: 14,
      color: colors.textPrimary,
    },
    buttonsRow: {
      flexDirection: "row",
      gap: 12,
      marginTop: 24,
    },
    submitBtnField: {
      paddingVertical: 16,
      paddingHorizontal: 24,
      borderRadius: 15,
      alignItems: "center",
      flex: 1,
    },
    draftBtnField: {
      backgroundColor: colors.surfaceTertiary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    draftBtnTextField: {
      color: colors.textSecondary,
      fontSize: 15,
      fontWeight: "600",
    },
    publishBtnField: { backgroundColor: colors.accent },
    submitBtnTextField: { color: "white", fontSize: 15, fontWeight: "bold" },
    feedbackModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 32,
    },
    feedbackModalContent: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 28,
      width: "100%",
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15,
      shadowRadius: 24,
      elevation: 8,
    },
    feedbackModalIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      justifyContent: "center" as const,
      alignItems: "center" as const,
      marginBottom: 16,
    },
    feedbackModalIconSuccess: {
      backgroundColor: "#10B98120",
    },
    feedbackModalIconError: {
      backgroundColor: "#EF444420",
    },
    feedbackModalTitle: {
      fontSize: 20,
      fontWeight: "700" as const,
      color: colors.textPrimary,
      textAlign: "center" as const,
      marginBottom: 8,
    },
    feedbackModalMessage: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center" as const,
      lineHeight: 20,
      marginBottom: 24,
    },
    feedbackModalBtn: {
      width: "100%",
      paddingVertical: 14,
      borderRadius: 50,
      alignItems: "center" as const,
    },
    feedbackModalBtnSuccess: {
      backgroundColor: colors.accent,
    },
    feedbackModalBtnError: {
      backgroundColor: "#EF4444",
    },
    feedbackModalBtnText: {
      fontSize: 15,
      fontWeight: "600" as const,
      color: "white",
    },
  });
