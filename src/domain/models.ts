/** Modelos de domínio do Tatunix Pro (sem React, Supabase ou Expo). */

export type Perfil = "SUPER_ADMIN" | "ADMIN" | "TATUADOR";
export type Tier = "STARTER" | "PRO" | "PREMIUM";
export type Periodicidade = "MENSAL" | "TRIMESTRAL" | "SEMESTRAL" | "ANUAL";
export type StatusAgendamento = "AGENDADO" | "CONCLUIDO" | "CANCELADO" | "FALTOU";
export type StatusOrcamento = "PENDENTE" | "CONTRAPROPOSTA" | "APROVADO" | "NEGADO" | "CANCELADO";

/** O que o servidor diz sobre a conta logada (RPC meu_acesso). */
export interface MeuAcesso {
  usuarioId: string | null;
  nome: string | null;
  fotoPath: string | null;
  perfil: Perfil | null;
  estudioId: string | null;
  estudioNome: string | null;
  tier: Tier | null;
  dataVencimento: string | null;
  motivoBloqueio: string | null;
  mfaExigido: boolean;
  mfaOk: boolean;
}

/** Em que ponto do acesso o usuário está; decide qual tela mostrar. */
export type Etapa = "carregando" | "login" | "mfa" | "bloqueado" | "painel";

export interface ResumoFinanceiro {
  ano: number;
  mes: number;
  bruto: number;
  comissoes: number;
  /** Nulo para o tatuador (ele não vê o líquido do estúdio). */
  liquidoEstudio: number | null;
  sessoes: number;
}

export interface SessaoDoDia {
  id: string;
  inicio: string;
  fim: string;
  status: StatusAgendamento;
  valor: number | null;
  clienteNome: string;
  tatuadorNome: string;
  corAgenda: string | null;
}

export interface EstudioResumo {
  id: string;
  nome: string;
  tier: Tier;
  periodicidade: Periodicidade | null;
  dataVencimento: string | null;
  limiteTatuadores: number;
  ativo: boolean;
}
