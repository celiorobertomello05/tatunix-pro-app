import type { Mes } from "../domain/financeiro";
import type { ResumoFinanceiro } from "../../../shared/domain/models";
import { requireSupabase } from "../../../shared/lib/supabase";

/** Financeiro, caixa e relatórios (funções do banco; só ADMIN, conferido no servidor). */

const n = (v: unknown) => Number(v ?? 0);

export async function resumoDoMes(m: Mes): Promise<ResumoFinanceiro> {
  const { data, error } = await requireSupabase().rpc("financeiro_resumo", { p_ano: m.ano, p_mes: m.mes });
  if (error) throw error;
  const r = ((data as Record<string, unknown>[] | null) ?? [])[0] ?? {};
  return {
    ano: n(r.ano),
    mes: n(r.mes),
    bruto: n(r.bruto),
    comissoes: n(r.comissoes),
    liquidoEstudio: r.liquido_estudio === null || r.liquido_estudio === undefined ? null : n(r.liquido_estudio),
    sessoes: n(r.sessoes),
  };
}

export interface ComissaoTatuador {
  tatuadorId: string;
  nome: string;
  bruto: number;
  comissao: number;
  sessoes: number;
}

export async function comissoesDoMes(m: Mes): Promise<ComissaoTatuador[]> {
  const { data, error } = await requireSupabase().rpc("financeiro_por_tatuador", { p_ano: m.ano, p_mes: m.mes });
  if (error) throw error;
  return ((data as Record<string, unknown>[] | null) ?? []).map((r) => ({
    tatuadorId: String(r.tatuador_id),
    nome: String(r.nome),
    bruto: n(r.bruto),
    comissao: n(r.comissao),
    sessoes: n(r.sessoes),
  }));
}

export interface Metas {
  faturamento: number | null;
  liquido: number | null;
  sessoes: number | null;
}

export async function metasDoEstudio(estudioId: string): Promise<Metas> {
  const { data, error } = await requireSupabase()
    .from("estudio")
    .select("meta_faturamento, meta_liquido, meta_sessoes")
    .eq("id", estudioId)
    .single();
  if (error) throw error;
  const v = (x: unknown) => (x === null || x === undefined ? null : Number(x));
  return { faturamento: v(data.meta_faturamento), liquido: v(data.meta_liquido), sessoes: v(data.meta_sessoes) };
}

// ---------------------------------------------------------------------------
// Caixa
// ---------------------------------------------------------------------------
export type FormaPagamento = "PIX" | "CARTAO" | "DINHEIRO" | "OUTRO";

export interface LinhaCaixa {
  id: string | null; // nulo = sessão concluída (não é lançamento manual)
  descricao: string;
  valor: number;
  formaPagamento: FormaPagamento | null;
  origem: "SESSAO" | "LANCAMENTO";
  data: string;
}

export interface PainelCaixa {
  entradas: LinhaCaixa[];
  saidas: LinhaCaixa[];
  totalEntradas: number;
  totalSaidas: number;
  saldo: number;
}

function linha(r: Record<string, unknown>): LinhaCaixa {
  return {
    id: (r.id as string | null) ?? null,
    descricao: String(r.descricao),
    valor: n(r.valor),
    formaPagamento: (r.forma_pagamento as FormaPagamento | null) ?? null,
    origem: r.origem === "SESSAO" ? "SESSAO" : "LANCAMENTO",
    data: String(r.data),
  };
}

export async function caixaDoMes(m: Mes): Promise<PainelCaixa> {
  const { data, error } = await requireSupabase().rpc("financeiro_painel", { p_ano: m.ano, p_mes: m.mes });
  if (error) throw error;
  const p = data as Record<string, unknown>;
  return {
    entradas: ((p.entradas as Record<string, unknown>[]) ?? []).map(linha),
    saidas: ((p.saidas as Record<string, unknown>[]) ?? []).map(linha),
    totalEntradas: n(p.total_entradas),
    totalSaidas: n(p.total_saidas),
    saldo: n(p.saldo),
  };
}

export interface NovoLancamento {
  tipo: "ENTRADA" | "SAIDA";
  descricao: string;
  valor: number;
  formaPagamento: FormaPagamento | null;
  data: string;
}

export async function lancar(l: NovoLancamento) {
  const { error } = await requireSupabase().from("movimentacao").insert({
    tipo: l.tipo,
    descricao: l.descricao.trim(),
    valor: l.valor,
    forma_pagamento: l.formaPagamento,
    data: l.data,
  });
  if (error) throw error;
}

/** Exclusão lógica do lançamento. */
export async function removerLancamento(id: string) {
  const { error } = await requireSupabase().from("movimentacao").update({ ativo: false }).eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Relatórios
// ---------------------------------------------------------------------------
export interface Relatorio {
  faturamento: number;
  comissoes: number;
  sessoesConcluidas: number;
  ticketMedio: number;
  porStatus: Record<string, number>;
  rankingTatuadores: { nome: string; faturamento: number; sessoes: number }[];
  topClientes: { nome: string; valor: number; sessoes: number }[];
}

export async function relatorio(inicio: string, fim: string): Promise<Relatorio> {
  const { data, error } = await requireSupabase().rpc("relatorio_periodo", { p_inicio: inicio, p_fim: fim });
  if (error) throw error;
  const r = data as Record<string, unknown>;
  const lista = (x: unknown) => ((x as Record<string, unknown>[]) ?? []);
  return {
    faturamento: n(r.faturamento),
    comissoes: n(r.comissoes),
    sessoesConcluidas: n(r.sessoes_concluidas),
    ticketMedio: n(r.ticket_medio),
    porStatus: Object.fromEntries(Object.entries((r.por_status as Record<string, unknown>) ?? {}).map(([k, v]) => [k, n(v)])),
    rankingTatuadores: lista(r.ranking_tatuadores).map((t) => ({ nome: String(t.nome), faturamento: n(t.faturamento), sessoes: n(t.sessoes) })),
    topClientes: lista(r.top_clientes).map((c) => ({ nome: String(c.nome), valor: n(c.valor), sessoes: n(c.sessoes) })),
  };
}
