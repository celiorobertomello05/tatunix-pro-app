/**
 * Tokens visuais do Tatunix Pro — os mesmos da versão web (frontend/src/index.css do
 * repositório Java): preto, dourado #D4A548 e a fonte Inter.
 * Todas as cores, fontes e medidas do app devem vir daqui.
 */
export const colors = {
  bg: "#09090B",
  /** Fundo da barra inferior e da folha "Mais". */
  barra: "#0C0C10",
  surface: "#121217",
  surface2: "#17171F",
  /** Cartões sobre o papel de parede: superfície levemente translúcida. */
  cartao: "rgba(18,18,23,0.92)",
  overlay: "rgba(9,9,11,0.82)",
  border: "rgba(255,255,255,0.07)",
  borderMd: "rgba(255,255,255,0.13)",
  primary: "#D4A548",
  primaryPressed: "#C49438",
  primaryGlow: "rgba(212,165,72,0.35)",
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

/** Inter, carregada em App.tsx. Cada peso é uma família (exigência do Android). */
export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  extrabold: "Inter_800ExtraBold",
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

/** Largura máxima do conteúdo. */
export const CONTENT_MAX_WIDTH = 1200;
/** A partir desta largura a tela é tratada como computador (layout largo). */
export const BREAKPOINT_LARGO = 900;
/** Largura mínima de cada botão da barra inferior; define quantos cabem antes de usar o "Mais". */
export const LARGURA_ABA = 84;
/** Abaixo desta largura a tela é tratada como celular em pé (layout compacto). */
export const BREAKPOINT_COMPACTO = 600;
/** Altura mínima de qualquer área de toque no layout compacto (recomendação de acessibilidade). */
export const ALVO_TOQUE = 44;

export type Tom = "primary" | "success" | "info" | "warning" | "danger" | "neutral";

export const tons: Record<Tom, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.primarySubtle, fg: colors.primary, border: colors.primaryBorder },
  success: { bg: colors.successSubtle, fg: colors.success, border: "rgba(34,197,94,0.35)" },
  info: { bg: colors.infoSubtle, fg: colors.info, border: "rgba(59,130,246,0.35)" },
  warning: { bg: colors.warningSubtle, fg: colors.warning, border: "rgba(245,158,11,0.35)" },
  danger: { bg: colors.dangerSubtle, fg: colors.danger, border: "rgba(239,68,68,0.35)" },
  neutral: { bg: colors.surface2, fg: colors.text2, border: colors.borderMd },
};
