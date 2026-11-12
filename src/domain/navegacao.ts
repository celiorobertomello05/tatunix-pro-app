import type { Perfil } from "./models";

/** Telas acessíveis pelo menu. Cada perfil vê só as suas (o banco também confere). */
export type Rota =
  | "painel"
  | "agenda"
  | "clientes"
  | "orcamentos"
  | "notificacoes"
  | "financeiro"
  | "caixa"
  | "relatorios"
  | "estudios"
  | "tatuadores"
  | "configuracoes";

export const NOME_ROTA: Record<Rota, string> = {
  painel: "Painel",
  agenda: "Agenda",
  clientes: "Clientes",
  orcamentos: "Orçamentos",
  notificacoes: "Notificações",
  financeiro: "Financeiro",
  caixa: "Caixa",
  relatorios: "Relatórios",
  estudios: "Estúdios",
  tatuadores: "Tatuadores",
  configuracoes: "Configurações",
};

const MENU: Record<Perfil, Rota[]> = {
  SUPER_ADMIN: ["painel", "estudios", "configuracoes"],
  ADMIN: [
    "painel",
    "agenda",
    "clientes",
    "orcamentos",
    "financeiro",
    "caixa",
    "relatorios",
    "tatuadores",
    "notificacoes",
    "configuracoes",
  ],
  TATUADOR: ["painel", "agenda", "clientes", "orcamentos", "notificacoes", "configuracoes"],
};

export function menuDoPerfil(perfil: Perfil): Rota[] {
  return MENU[perfil];
}

/** Rota pedida, se o perfil pode vê-la; senão, o painel. */
export function rotaPermitida(perfil: Perfil, rota: Rota): Rota {
  return MENU[perfil].includes(rota) ? rota : "painel";
}
