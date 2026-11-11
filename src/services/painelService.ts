import type { EstudioResumo, ResumoFinanceiro, SessaoDoDia, StatusOrcamento } from "../domain/models";
import { requireSupabase } from "../lib/supabase";

/**
 * Dados dos painéis. Nenhum filtro de estúdio ou de tatuador é feito aqui:
 * o RLS do banco já entrega só o que o perfil logado pode ver.
 */

export async function resumoFinanceiroDoMes(): Promise<ResumoFinanceiro> {
  const { data, error } = await requireSupabase().rpc("financeiro_resumo");
  if (error) throw error;
  const r = ((data as Record<string, number | null>[] | null) ?? [])[0] ?? {};
  return {
    ano: Number(r.ano),
    mes: Number(r.mes),
    bruto: Number(r.bruto ?? 0),
    comissoes: Number(r.comissoes ?? 0),
    liquidoEstudio: r.liquido_estudio === null || r.liquido_estudio === undefined ? null : Number(r.liquido_estudio),
    sessoes: Number(r.sessoes ?? 0),
  };
}

interface SessaoBruta {
  id: string;
  inicio: string;
  fim: string;
  status: SessaoDoDia["status"];
  valor: number | null;
  cliente: { nome: string } | null;
  tatuador: { nome: string; cor_agenda: string | null } | null;
}

/** Sessões de hoje (fuso de São Paulo). ADMIN recebe todas; TATUADOR, só as dele. */
export async function sessoesDeHoje(): Promise<SessaoDoDia[]> {
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const { data, error } = await requireSupabase()
    .from("agendamento")
    .select("id, inicio, fim, status, valor, cliente:cliente_id(nome), tatuador:tatuador_id(nome, cor_agenda)")
    .eq("ativo", true)
    .gte("inicio", `${hoje}T00:00:00-03:00`)
    .lte("inicio", `${hoje}T23:59:59.999-03:00`)
    .order("inicio");
  if (error) throw error;
  return (data as unknown as SessaoBruta[]).map((s) => ({
    id: s.id,
    inicio: s.inicio,
    fim: s.fim,
    status: s.status,
    valor: s.valor,
    clienteNome: s.cliente?.nome ?? "—",
    tatuadorNome: s.tatuador?.nome ?? "—",
    corAgenda: s.tatuador?.cor_agenda ?? null,
  }));
}

/** Quantidade de orçamentos por status visíveis para o perfil. */
export async function orcamentosPorStatus(): Promise<Partial<Record<StatusOrcamento, number>>> {
  const { data, error } = await requireSupabase().from("orcamento").select("status");
  if (error) throw error;
  const contagem: Partial<Record<StatusOrcamento, number>> = {};
  for (const { status } of data as { status: StatusOrcamento }[]) {
    contagem[status] = (contagem[status] ?? 0) + 1;
  }
  return contagem;
}

export async function notificacoesNaoLidas(): Promise<number> {
  const { count, error } = await requireSupabase()
    .from("notificacao")
    .select("id", { count: "exact", head: true })
    .eq("lida", false);
  if (error) throw error;
  return count ?? 0;
}

/** SUPER_ADMIN: todos os estúdios com plano e licença. */
export async function listarEstudios(): Promise<EstudioResumo[]> {
  const { data, error } = await requireSupabase()
    .from("estudio")
    .select("id, nome, tier, periodicidade, data_vencimento, limite_tatuadores, ativo")
    .order("nome");
  if (error) throw error;
  return (data ?? []).map((e) => ({
    id: e.id,
    nome: e.nome,
    tier: e.tier,
    periodicidade: e.periodicidade,
    dataVencimento: e.data_vencimento,
    limiteTatuadores: e.limite_tatuadores,
    ativo: e.ativo,
  }));
}
