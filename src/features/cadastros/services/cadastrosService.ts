import type { EstudioResumo, Periodicidade, Tier } from "../../../shared/domain/models";
import { requireSupabase } from "../../../shared/lib/supabase";

/** Estúdios (SUPER_ADMIN), tatuadores (ADMIN) e dados da própria conta. O RLS limita tudo. */

// ---------------------------------------------------------------------------
// Estúdios — SUPER_ADMIN
// ---------------------------------------------------------------------------
export async function definirStatusEstudio(id: string, ativo: boolean) {
  const { error } = await requireSupabase().from("estudio").update({ ativo }).eq("id", id);
  if (error) throw error;
}

export async function renovarLicenca(id: string, periodicidade?: Periodicidade) {
  const { data, error } = await requireSupabase().rpc("estudio_renovar_licenca", {
    p_estudio_id: id,
    p_periodicidade: periodicidade ?? null,
  });
  if (error) throw error;
  return data as string;
}

export async function alterarPlano(id: string, tier: Tier, limiteTatuadores: number) {
  const { error } = await requireSupabase()
    .from("estudio")
    .update({ tier, limite_tatuadores: limiteTatuadores })
    .eq("id", id);
  if (error) throw error;
}

export interface AdminDoEstudio {
  id: string;
  nome: string;
  ativo: boolean;
}

export async function adminsDoEstudio(estudioId: string): Promise<AdminDoEstudio[]> {
  const { data, error } = await requireSupabase()
    .from("perfil_usuario")
    .select("id, nome, ativo")
    .eq("estudio_id", estudioId)
    .eq("perfil", "ADMIN")
    .order("nome");
  if (error) throw error;
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Tatuadores — ADMIN
// ---------------------------------------------------------------------------
export interface Tatuador {
  id: string;
  usuarioId: string | null;
  nome: string;
  especialidade: string | null;
  telefone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagram: string | null;
  percentualComissao: number | null;
  chavePix: string | null;
  corAgenda: string | null;
  ativo: boolean;
}

export type DadosTatuador = Omit<Tatuador, "id" | "usuarioId" | "ativo">;

const COLUNAS_TATUADOR =
  "id, usuario_id, nome, especialidade, telefone, whatsapp, email, instagram, percentual_comissao, chave_pix, cor_agenda, ativo";

interface TatuadorBruto {
  id: string;
  usuario_id: string | null;
  nome: string;
  especialidade: string | null;
  telefone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagram: string | null;
  percentual_comissao: number | null;
  chave_pix: string | null;
  cor_agenda: string | null;
  ativo: boolean;
}

export async function listarTatuadores(): Promise<Tatuador[]> {
  const { data, error } = await requireSupabase()
    .from("tatuador")
    .select(COLUNAS_TATUADOR)
    .order("ativo", { ascending: false })
    .order("nome");
  if (error) throw error;
  return ((data ?? []) as TatuadorBruto[]).map((t) => ({
    id: t.id,
    usuarioId: t.usuario_id,
    nome: t.nome,
    especialidade: t.especialidade,
    telefone: t.telefone,
    whatsapp: t.whatsapp,
    email: t.email,
    instagram: t.instagram,
    percentualComissao: t.percentual_comissao === null ? null : Number(t.percentual_comissao),
    chavePix: t.chave_pix,
    corAgenda: t.cor_agenda,
    ativo: t.ativo,
  }));
}

function colunasTatuador(d: DadosTatuador) {
  const vazio = (s: string | null) => (s && s.trim() ? s.trim() : null);
  return {
    nome: d.nome.trim(),
    especialidade: vazio(d.especialidade),
    telefone: vazio(d.telefone),
    whatsapp: vazio(d.whatsapp),
    email: vazio(d.email),
    instagram: vazio(d.instagram),
    percentual_comissao: d.percentualComissao,
    chave_pix: vazio(d.chavePix),
    cor_agenda: vazio(d.corAgenda),
  };
}

export async function salvarTatuador(id: string | null, dados: DadosTatuador) {
  const db = requireSupabase();
  const { error } = id
    ? await db.from("tatuador").update(colunasTatuador(dados)).eq("id", id)
    : await db.from("tatuador").insert(colunasTatuador(dados));
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Minha conta e meu estúdio
// ---------------------------------------------------------------------------
export async function alterarMeuNome(usuarioId: string, nome: string) {
  const { error } = await requireSupabase().from("perfil_usuario").update({ nome: nome.trim() }).eq("id", usuarioId);
  if (error) throw error;
}

export async function trocarMinhaSenha(novaSenha: string) {
  const { error } = await requireSupabase().auth.updateUser({ password: novaSenha });
  if (error) throw error;
}

export interface DadosEstudio {
  nome: string;
  email: string | null;
  telefone: string | null;
  metaFaturamento: number | null;
  metaLiquido: number | null;
  metaSessoes: number | null;
}

export async function carregarMeuEstudio(estudioId: string): Promise<DadosEstudio> {
  const { data, error } = await requireSupabase()
    .from("estudio")
    .select("nome, email, telefone, meta_faturamento, meta_liquido, meta_sessoes")
    .eq("id", estudioId)
    .single();
  if (error) throw error;
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    nome: data.nome,
    email: data.email,
    telefone: data.telefone,
    metaFaturamento: num(data.meta_faturamento),
    metaLiquido: num(data.meta_liquido),
    metaSessoes: num(data.meta_sessoes),
  };
}

export async function salvarMeuEstudio(estudioId: string, d: DadosEstudio) {
  const { error } = await requireSupabase()
    .from("estudio")
    .update({
      nome: d.nome.trim(),
      email: d.email?.trim() || null,
      telefone: d.telefone?.trim() || null,
      meta_faturamento: d.metaFaturamento,
      meta_liquido: d.metaLiquido,
      meta_sessoes: d.metaSessoes,
    })
    .eq("id", estudioId);
  if (error) throw error;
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
