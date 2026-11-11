/**
 * Tokens visuais do Tatunix Pro (mesma identidade da versão web: preto e dourado).
 * Todas as cores e medidas do app devem vir daqui.
 */
export const colors = {
  bg: "#09090B",
  surface: "#121217",
  surface2: "#17171F",
  border: "rgba(255,255,255,0.08)",
  borderMd: "rgba(255,255,255,0.14)",
  primary: "#D4A548",
  primaryPressed: "#C49438",
  primarySubtle: "rgba(212,165,72,0.10)",
  primaryBorder: "rgba(212,165,72,0.28)",
  onPrimary: "#09090B",
  success: "#22C55E",
  successSubtle: "rgba(34,197,94,0.12)",
  info: "#3B82F6",
  infoSubtle: "rgba(59,130,246,0.12)",
  warning: "#F59E0B",
  warningSubtle: "rgba(245,158,11,0.12)",
  danger: "#EF4444",
  dangerSubtle: "rgba(239,68,68,0.12)",
  text: "#FFFFFF",
  text2: "#A1A1AA",
  text3: "#71717A",
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

/** Largura máxima do conteúdo na web e em tablets. */
export const CONTENT_MAX_WIDTH = 960;

export type Tom = "primary" | "success" | "info" | "warning" | "danger" | "neutral";

export const tons: Record<Tom, { bg: string; fg: string }> = {
  primary: { bg: colors.primarySubtle, fg: colors.primary },
  success: { bg: colors.successSubtle, fg: colors.success },
  info: { bg: colors.infoSubtle, fg: colors.info },
  warning: { bg: colors.warningSubtle, fg: colors.warning },
  danger: { bg: colors.dangerSubtle, fg: colors.danger },
  neutral: { bg: colors.surface2, fg: colors.text2 },
};
