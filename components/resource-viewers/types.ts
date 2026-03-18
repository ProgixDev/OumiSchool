export interface ResourceViewerProps {
  visible: boolean;
  resourceId: string;
  resourceTitle: string;
  onClose: () => void;
}

export function buildViewUrl(resourceId: string, token: string): string {
  const apiBase = (
    process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000"
  ).replace(/\/+$/, "");
  return `${apiBase}/resources/${resourceId}/view?token=${token}`;
}

export function buildDownloadUrl(resourceId: string, token: string): string {
  const apiBase = (
    process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000"
  ).replace(/\/+$/, "");
  return `${apiBase}/resources/${resourceId}/download?token=${token}`;
}
