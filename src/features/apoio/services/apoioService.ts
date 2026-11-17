import { requireSupabase } from "../../../shared/lib/supabase";

/** Estoque, avaliações, marketing e log de auditoria. O RLS e as funções do banco limitam por perfil. */

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

// ---------------------------------------------------------------------------
// Estoque (ADMIN)
// ---------------------------------------------------------------------------
export interface ItemEstoque {
  id: string;
  nome: string;
  categoria: string | null;
  quantidade: number;
  unidade: string | null;
  estoqueMinimo: number;
  precoCusto: number | null;
}

export type DadosItem = Omit<ItemEstoque, "id">;

export { abaixoDoMinimo } from "../domain/estoque";

export async function listarEstoque(): Promise<ItemEstoque[]> {
  const { data, error } = await requireSupabase()
    .from("item_estoque")
    .select("id, nome, categoria, quantidade, unidade, estoque_minimo, preco_custo")
    .eq("ativo", true)
    .order("nome");
  if (error) throw error;
  return (data ?? []).map((i) => ({
    id: i.id,
    nome: i.nome,
    categoria: i.categoria,
    quantidade: i.quantidade,
    unidade: i.unidade,
    estoqueMinimo: i.estoque_minimo,
    precoCusto: num(i.preco_custo),
  }));
}

export async function salvarItem(id: string | null, d: DadosItem) {
  const colunas = {
    nome: d.nome.trim(),
    categoria: d.categoria?.trim() || null,
    quantidade: d.quantidade,
    unidade: d.unidade?.trim() || null,
    estoque_minimo: d.estoqueMinimo,
    preco_custo: d.precoCusto,
  };
  const db = requireSupabase();
  const { error } = id ? await db.from("item_estoque").update(colunas).eq("id", id) : await db.from("item_estoque").insert(colunas);
  if (error) throw error;
}

export async function ajustarQuantidade(id: string, quantidade: number) {
  const { error } = await requireSupabase().from("item_estoque").update({ quantidade: Math.max(0, quantidade) }).eq("id", id);
  if (error) throw error;
}

export async function removerItem(id: string) {
  const { error } = await requireSupabase().from("item_estoque").update({ ativo: false }).eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Avaliações
// ---------------------------------------------------------------------------
export interface Avaliacao {
  id: string;
  nota: number;
  comentario: string | null;
  criadoEm: string;
  clienteNome: string;
  tatuadorNome: string;
}

export async function listarAvaliacoes(): Promise<Avaliacao[]> {
  const { data, error } = await requireSupabase()
    .from("avaliacao")
    .select("id, nota, comentario, criado_em, agendamento:agendamento_id(cliente:cliente_id(nome), tatuador:tatuador_id(nome))")
    .order("criado_em", { ascending: false })
    .limit(100);
  if (error) throw error;
  type Bruto = {
    id: string;
    nota: number;
    comentario: string | null;
    criado_em: string;
    agendamento: { cliente: { nome: string } | null; tatuador: { nome: string } | null } | null;
  };
  return (data as unknown as Bruto[]).map((a) => ({
    id: a.id,
    nota: a.nota,
    comentario: a.comentario,
    criadoEm: a.criado_em,
    clienteNome: a.agendamento?.cliente?.nome ?? "—",
    tatuadorNome: a.agendamento?.tatuador?.nome ?? "—",
  }));
}

export interface SessaoAvaliavel {
  agendamentoId: string;
  inicio: string;
  clienteNome: string;
  tatuadorNome: string;
}

export async function sessoesAvaliaveis(): Promise<SessaoAvaliavel[]> {
  const { data, error } = await requireSupabase().rpc("avaliacoes_sessoes_avaliaveis");
  if (error) throw error;
  return ((data as Record<string, string>[] | null) ?? []).map((s) => ({
    agendamentoId: s.agendamento_id,
    inicio: s.inicio,
    clienteNome: s.cliente_nome,
    tatuadorNome: s.tatuador_nome,
  }));
}

export interface PosicaoRanking {
  tatuadorId: string;
  nome: string;
  media: number;
  total: number;
}

export async function rankingAvaliacoes(): Promise<PosicaoRanking[]> {
  const { data, error } = await requireSupabase().rpc("avaliacoes_ranking");
  if (error) throw error;
  return ((data as Record<string, unknown>[] | null) ?? []).map((r) => ({
    tatuadorId: String(r.tatuador_id),
    nome: String(r.nome),
    media: Number(r.media),
    total: Number(r.total),
  }));
}

export async function registrarAvaliacao(agendamentoId: string, nota: number, comentario: string) {
  const { error } = await requireSupabase()
    .from("avaliacao")
    .insert({ agendamento_id: agendamentoId, nota, comentario: comentario.trim() || null });
  if (error) throw error;
}

export async function removerAvaliacao(id: string) {
  const { error } = await requireSupabase().from("avaliacao").delete().eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Marketing (ADMIN)
// ---------------------------------------------------------------------------
export interface Marketing {
  aniversariantes: { id: string; nome: string; telefone: string | null; dia: number }[];
  semRetorno: { id: string; nome: string; telefone: string | null; ultimaSessao: string | null; dias: number | null }[];
  retencao: { clientesAtivos: number; comMaisDeUmaSessao: number; percentual: number };
}

export async function painelMarketing(mes: number, mesesSemRetorno: number): Promise<Marketing> {
  const { data, error } = await requireSupabase().rpc("marketing_painel", {
    p_mes: mes,
    p_meses_sem_retorno: mesesSemRetorno,
  });
  if (error) throw error;
  const m = data as Record<string, unknown>;
  const lista = (x: unknown) => ((x as Record<string, unknown>[]) ?? []);
  const r = (m.retencao as Record<string, unknown>) ?? {};
  return {
    aniversariantes: lista(m.aniversariantes).map((c) => ({
      id: String(c.id),
      nome: String(c.nome),
      telefone: (c.telefone as string | null) ?? null,
      dia: Number(c.dia),
    })),
    semRetorno: lista(m.sem_retorno).map((c) => ({
      id: String(c.id),
      nome: String(c.nome),
      telefone: (c.telefone as string | null) ?? null,
      ultimaSessao: (c.ultima_sessao as string | null) ?? null,
      dias: num(c.dias),
    })),
    retencao: {
      clientesAtivos: Number(r.clientes_ativos ?? 0),
      comMaisDeUmaSessao: Number(r.com_mais_de_uma_sessao ?? 0),
      percentual: Number(r.percentual ?? 0),
    },
  };
}

// ---------------------------------------------------------------------------
// Log de auditoria (SUPER_ADMIN: tudo; ADMIN: o do estúdio)
// ---------------------------------------------------------------------------
export interface RegistroAuditoria {
  id: number;
  criadoEm: string;
  perfil: string | null;
  usuarioNome: string | null;
  estudioId: string | null;
  acao: string;
  tabela: string;
  campos: string[] | null;
}

export async function logAuditoria(): Promise<RegistroAuditoria[]> {
  const db = requireSupabase();
  const { data, error } = await db
    .from("log_auditoria")
    .select("id, criado_em, perfil, usuario_id, estudio_id, acao, tabela, campos")
    .order("criado_em", { ascending: false })
    .limit(200);
  if (error) throw error;
  const ids = [...new Set((data ?? []).map((l) => l.usuario_id).filter(Boolean))] as string[];
  const nomes = new Map<string, string>();
  if (ids.length) {
    const { data: pessoas } = await db.from("perfil_usuario").select("id, nome").in("id", ids);
    for (const p of pessoas ?? []) nomes.set(p.id, p.nome);
  }
  return (data ?? []).map((l) => ({
    id: l.id,
    criadoEm: l.criado_em,
    perfil: l.perfil,
    usuarioNome: l.usuario_id ? (nomes.get(l.usuario_id) ?? "Usuário de outro estúdio") : "Servidor",
    estudioId: l.estudio_id,
    acao: l.acao,
    tabela: l.tabela,
    campos: l.campos,
  }));
}

// ---------------------------------------------------------------------------
// Alertas de segurança (SUPER_ADMIN)
// ---------------------------------------------------------------------------
export interface AlertaSeguranca {
  id: number;
  criadoEm: string;
  regra: string;
  gravidade: "INFO" | "ATENCAO" | "CRITICO";
  descricao: string;
  resolvido: boolean;
}

export async function alertasAbertos(): Promise<AlertaSeguranca[]> {
  const { data, error } = await requireSupabase()
    .from("alerta_seguranca")
    .select("id, criado_em, regra, gravidade, descricao, resolvido")
    .eq("resolvido", false)
    .order("criado_em", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((a) => ({
    id: a.id,
    criadoEm: a.criado_em,
    regra: a.regra,
    gravidade: a.gravidade,
    descricao: a.descricao,
    resolvido: a.resolvido,
  }));
}

export async function resolverAlerta(id: number) {
  const { error } = await requireSupabase()
    .from("alerta_seguranca")
    .update({ resolvido: true, resolvido_em: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}
