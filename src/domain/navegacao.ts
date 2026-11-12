import type { Perfil } from "./models";

/** Telas acessíveis pelo menu. Cada perfil vê só as suas (o banco também confere). */
export type Rota = "painel" | "estudios" | "tatuadores" | "configuracoes";

export const NOME_ROTA: Record<Rota, string> = {
  painel: "Painel",
  estudios: "Estúdios",
  tatuadores: "Tatuadores",
  configuracoes: "Configurações",
};

const MENU: Record<Perfil, Rota[]> = {
  SUPER_ADMIN: ["painel", "estudios", "configuracoes"],
  ADMIN: ["painel", "tatuadores", "configuracoes"],
  TATUADOR: ["painel", "configuracoes"],
};

export function menuDoPerfil(perfil: Perfil): Rota[] {
  return MENU[perfil];
}

/** Rota pedida, se o perfil pode vê-la; senão, o painel. */
export function rotaPermitida(perfil: Perfil, rota: Rota): Rota {
  return MENU[perfil].includes(rota) ? rota : "painel";
}
