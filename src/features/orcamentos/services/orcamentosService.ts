import type { StatusOrcamento } from "../../../shared/domain/models";
import type { DadosOrcamento } from "../domain/orcamento";
import { requireSupabase } from "../../../shared/lib/supabase";

/** Orçamentos: leitura pelo RLS; toda mudança de status passa pelas RPCs do servidor. */

export interface Orcamento extends DadosOrcamento {
  id: string;
  tatuadorNome: string;
  status: StatusOrcamento;
  obsEstudio: string | null;
  criadoEm: string;
  respondidoEm: string | null;
}

interface Bruto {
  id: string;
  cliente_nome: string;
  descricao: string;
  local_corpo: string | null;
  largura_cm: number | null;
  altura_cm: number | null;
  valor_proposto: number | null;
  prazo_estimado: string;
  observacao_tatuador: string | null;
  status: StatusOrcamento;
  obs_contraproposta: string | null;
  criado_em: string;
  respondido_em: string | null;
  tatuador: { nome: string } | null;
}

const num = (v: number | null) => (v === null ? null : Number(v));

export async function listarOrcamentos(): Promise<Orcamento[]> {
  const { data, error } = await requireSupabase()
    .from("orcamento")
    .select(
      "id, cliente_nome, descricao, local_corpo, largura_cm, altura_cm, valor_proposto, prazo_estimado, observacao_tatuador, status, obs_contraproposta, criado_em, respondido_em, tatuador:tatuador_id(nome)",
    )
    .order("criado_em", { ascending: false });
  if (error) throw error;
  return (data as unknown as Bruto[]).map((o) => ({
    id: o.id,
    clienteNome: o.cliente_nome,
    descricao: o.descricao,
    localCorpo: o.local_corpo ?? "",
    larguraCm: num(o.largura_cm),
    alturaCm: num(o.altura_cm),
    valorProposto: num(o.valor_proposto),
    prazoEstimado: o.prazo_estimado,
    observacaoTatuador: o.observacao_tatuador ?? "",
    status: o.status,
    obsEstudio: o.obs_contraproposta,
    criadoEm: o.criado_em,
    respondidoEm: o.respondido_em,
    tatuadorNome: o.tatuador?.nome ?? "—",
  }));
}

function parametros(d: DadosOrcamento) {
  return {
    p_cliente_nome: d.clienteNome,
    p_descricao: d.descricao,
    p_local_corpo: d.localCorpo,
    p_largura_cm: d.larguraCm,
    p_altura_cm: d.alturaCm,
    p_valor_proposto: d.valorProposto,
    p_prazo_estimado: d.prazoEstimado,
    p_observacao_tatuador: d.observacaoTatuador,
  };
}

async function rpc(nome: string, args: Record<string, unknown>) {
  const { error } = await requireSupabase().rpc(nome, args);
  if (error) throw error;
}

// TATUADOR
export const enviarOrcamento = (d: DadosOrcamento) => rpc("orcamento_enviar", parametros(d));
export const reenviarOrcamento = (id: string, d: DadosOrcamento) => rpc("orcamento_reenviar", { p_id: id, ...parametros(d) });
export const cancelarOrcamento = (id: string) => rpc("orcamento_cancelar", { p_id: id });

// ADMIN
export const aprovarOrcamento = (id: string) => rpc("orcamento_aprovar", { p_id: id });
export const negarOrcamento = (id: string, motivo: string) => rpc("orcamento_negar", { p_id: id, p_motivo: motivo });
export const pedirRevisao = (id: string, observacao: string) =>
  rpc("orcamento_pedir_revisao", { p_id: id, p_observacao: observacao });
