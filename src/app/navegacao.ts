import type { Perfil } from "../shared/domain/models";

/** Telas da área logada. Cada perfil vê só as suas (o banco também confere). */
export type Rota =
  | "painel"
  | "agenda"
  | "clientes"
  | "orcamentos"
  | "notificacoes"
  | "financeiro"
  | "caixa"
  | "relatorios"
  | "estoque"
  | "marketing"
  | "avaliacoes"
  | "auditoria"
  | "estudios"
  | "assinaturas"
  | "tatuadores"
  | "configuracoes";

/** Nomes do menu, os mesmos da versão web. */
export const NOME_ROTA: Record<Rota, string> = {
  painel: "Dashboard",
  agenda: "Agenda",
  clientes: "Clientes",
  orcamentos: "Orçamentos",
  notificacoes: "Notificações",
  financeiro: "Financeiro",
  caixa: "Caixa",
  relatorios: "Relatórios",
  estoque: "Estoque",
  marketing: "Marketing",
  avaliacoes: "Avaliações",
  auditoria: "Auditoria",
  estudios: "Estúdios",
  assinaturas: "Assinaturas",
  tatuadores: "Profissional",
  configuracoes: "Configurações",
};

export interface SecaoMenu {
  /** Título do grupo ("Gestão"); nulo = sem título. */
  titulo: string | null;
  rotas: Rota[];
}

/** Menu lateral por perfil, na ordem da versão web. */
const SECOES: Record<Perfil, SecaoMenu[]> = {
  SUPER_ADMIN: [
    { titulo: null, rotas: ["painel"] },
    { titulo: "Plataforma", rotas: ["estudios", "assinaturas"] },
    { titulo: "Segurança", rotas: ["auditoria"] },
    { titulo: null, rotas: ["configuracoes"] },
  ],
  ADMIN: [
    { titulo: null, rotas: ["painel", "agenda", "clientes", "tatuadores"] },
    {
      titulo: "Gestão",
      rotas: ["orcamentos", "financeiro", "caixa", "relatorios", "estoque", "marketing", "avaliacoes"], // auditoria: só SUPER_ADMIN (24/11)
    },
    { titulo: null, rotas: ["configuracoes"] },
  ],
  TATUADOR: [{ titulo: null, rotas: ["painel", "agenda", "clientes", "orcamentos", "avaliacoes", "configuracoes"] }],
};

/** Telas fora do menu, abertas pelo sino de notificações. */
const EXTRAS: Record<Perfil, Rota[]> = {
  SUPER_ADMIN: ["notificacoes"],
  ADMIN: ["notificacoes"],
  TATUADOR: ["notificacoes"],
};

/** Telas que ficam direto na barra inferior quando nem todas cabem; o resto vai para "Mais". */
const PRINCIPAIS: Record<Perfil, Rota[]> = {
  SUPER_ADMIN: ["painel", "estudios", "assinaturas", "configuracoes"],
  ADMIN: ["painel", "agenda", "clientes", "orcamentos"],
  TATUADOR: ["painel", "agenda", "clientes", "orcamentos"],
};

export interface AbasDoPerfil {
  /** Botões da barra inferior, na ordem do menu. */
  abas: Rota[];
  /** O que vai para a folha "Mais", com os grupos do menu; vazio quando todas cabem. */
  mais: SecaoMenu[];
}

/** Divide o menu entre a barra inferior e o "Mais", conforme quantos botões cabem na largura. */
export function abasDoPerfil(perfil: Perfil, cabem: number): AbasDoPerfil {
  const todas = SECOES[perfil].flatMap((s) => s.rotas);
  if (todas.length <= cabem) return { abas: todas, mais: [] };
  const abas = PRINCIPAIS[perfil];
  const mais = SECOES[perfil]
    .map((s) => ({ titulo: s.titulo, rotas: s.rotas.filter((r) => !abas.includes(r)) }))
    .filter((s) => s.rotas.length > 0);
  return { abas, mais };
}

export function secoesDoPerfil(perfil: Perfil): SecaoMenu[] {
  return SECOES[perfil];
}

/** Todas as telas que o perfil pode abrir (menu + extras). */
export function menuDoPerfil(perfil: Perfil): Rota[] {
  return [...SECOES[perfil].flatMap((s) => s.rotas), ...EXTRAS[perfil]];
}

/** Rota pedida, se o perfil pode vê-la; senão, o painel. */
export function rotaPermitida(perfil: Perfil, rota: Rota): Rota {
  return menuDoPerfil(perfil).includes(rota) ? rota : "painel";
}

export function temNotificacoes(perfil: Perfil): boolean {
  return EXTRAS[perfil].includes("notificacoes");
}
