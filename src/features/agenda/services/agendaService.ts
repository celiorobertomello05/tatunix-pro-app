import { limitesDoDia } from "../../../shared/domain/datas";
import type { StatusAgendamento } from "../../../shared/domain/models";
import { requireSupabase } from "../../../shared/lib/supabase";

/** Agenda: ADMIN vê e mexe em tudo do estúdio; TATUADOR só na própria (garantido pelo RLS). */

export interface Sessao {
  id: string;
  tatuadorId: string;
  clienteId: string;
  inicio: string;
  fim: string;
  status: StatusAgendamento;
  valor: number | null;
  descricao: string | null;
  clienteNome: string;
  tatuadorNome: string;
  corAgenda: string | null;
}

interface Bruto {
  id: string;
  tatuador_id: string;
  cliente_id: string;
  inicio: string;
  fim: string;
  status: StatusAgendamento;
  valor: number | null;
  descricao: string | null;
  cliente: { nome: string } | null;
  tatuador: { nome: string; cor_agenda: string | null } | null;
}

const COLUNAS =
  "id, tatuador_id, cliente_id, inicio, fim, status, valor, descricao, cliente:cliente_id(nome), tatuador:tatuador_id(nome, cor_agenda)";

function deBanco(s: Bruto): Sessao {
  return {
    id: s.id,
    tatuadorId: s.tatuador_id,
    clienteId: s.cliente_id,
    inicio: s.inicio,
    fim: s.fim,
    status: s.status,
    valor: s.valor === null ? null : Number(s.valor),
    descricao: s.descricao,
    clienteNome: s.cliente?.nome ?? "—",
    tatuadorNome: s.tatuador?.nome ?? "—",
    corAgenda: s.tatuador?.cor_agenda ?? null,
  };
}

export async function sessoesDoDia(data: string): Promise<Sessao[]> {
  const { inicio, fim } = limitesDoDia(data);
  const { data: linhas, error } = await requireSupabase()
    .from("agendamento")
    .select(COLUNAS)
    .eq("ativo", true)
    .gte("inicio", inicio)
    .lt("inicio", fim)
    .order("inicio");
  if (error) throw error;
  return (linhas as unknown as Bruto[]).map(deBanco);
}

/** Histórico de sessões de um cliente (TATUADOR vê só as dele). */
export async function historicoDoCliente(clienteId: string): Promise<Sessao[]> {
  const { data, error } = await requireSupabase()
    .from("agendamento")
    .select(COLUNAS)
    .eq("cliente_id", clienteId)
    .eq("ativo", true)
    .order("inicio", { ascending: false });
  if (error) throw error;
  return (data as unknown as Bruto[]).map(deBanco);
}

export interface DadosSessao {
  tatuadorId: string;
  clienteId: string;
  inicio: string;
  fim: string;
  valor: number | null;
  descricao: string;
}

export async function salvarSessao(id: string | null, d: DadosSessao) {
  const colunas = {
    tatuador_id: d.tatuadorId,
    cliente_id: d.clienteId,
    inicio: d.inicio,
    fim: d.fim,
    valor: d.valor,
    descricao: d.descricao.trim() || null,
  };
  const db = requireSupabase();
  const { error } = id
    ? await db.from("agendamento").update(colunas).eq("id", id)
    : await db.from("agendamento").insert(colunas);
  if (error) throw error;
}

export async function mudarStatus(id: string, status: StatusAgendamento) {
  const { error } = await requireSupabase().from("agendamento").update({ status }).eq("id", id);
  if (error) throw error;
}

/** Exclusão lógica (o tatuador é avisado quando quem remove é o estúdio). */
export async function removerSessao(id: string) {
  const { error } = await requireSupabase().from("agendamento").update({ ativo: false }).eq("id", id);
  if (error) throw error;
}

export interface Opcao {
  id: string;
  nome: string;
}

/** Tatuadores ativos visíveis (ADMIN: todos; TATUADOR: só ele mesmo). */
export async function tatuadoresAtivos(): Promise<(Opcao & { cor: string | null })[]> {
  const { data, error } = await requireSupabase()
    .from("tatuador")
    .select("id, nome, cor_agenda")
    .eq("ativo", true)
    .order("nome");
  if (error) throw error;
  return (data ?? []).map((t) => ({ id: t.id, nome: t.nome, cor: t.cor_agenda }));
}
