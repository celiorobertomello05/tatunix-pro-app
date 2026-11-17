import type { Etapa, MeuAcesso, Perfil, Tier } from "../../../shared/domain/models";

/** Qual tela mostrar para a conta logada. Bloqueio > MFA > painel. */
export function etapaDoAcesso(acesso: MeuAcesso | null): Etapa {
  if (!acesso) return "login";
  if (acesso.motivoBloqueio) return "bloqueado";
  if (acesso.mfaExigido && !acesso.mfaOk) return "mfa";
  return "painel";
}

export const NOME_PERFIL: Record<Perfil, string> = {
  SUPER_ADMIN: "Super admin",
  ADMIN: "Dono do estúdio",
  TATUADOR: "Tatuador",
};

/** Planos comerciais (PlanoTier.java): limite padrão de tatuadores e preço mensal. */
export const PLANOS: Record<Tier, { nome: string; limitePadrao: number; precoMensal: number }> = {
  STARTER: { nome: "Starter", limitePadrao: 1, precoMensal: 79 },
  PRO: { nome: "Pro", limitePadrao: 3, precoMensal: 149 },
  PREMIUM: { nome: "Premium", limitePadrao: 10, precoMensal: 249 },
};

/** Dias até o vencimento da licença (negativo = vencida). Datas no formato AAAA-MM-DD. */
export function diasParaVencer(dataVencimento: string | null, hoje: string): number | null {
  if (!dataVencimento) return null;
  const umDia = 24 * 60 * 60 * 1000;
  return Math.round((Date.parse(dataVencimento) - Date.parse(hoje)) / umDia);
}
