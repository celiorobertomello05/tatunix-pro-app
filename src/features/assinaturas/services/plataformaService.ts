import { requireSupabase } from "../../../shared/lib/supabase";
import type { PlanoVenda } from "../domain/assinatura";

/** Leituras do SUPER_ADMIN (o RLS libera plano, assinatura e pagamento só para ele). */

export type StatusAssinatura = "PENDENTE" | "PAGA" | "CANCELADA";

export interface AssinaturaEstudio {
  id: string;
  tier: string;
  valor: number;
  status: StatusAssinatura;
  criado_em: string;
  estudio: string;
}

export interface PagamentoAssinatura {
  id: string;
  metodo: "PIX" | "CARTAO_CREDITO" | "CARTAO_DEBITO";
  status: "APROVADO" | "RECUSADO" | "PENDENTE";
  valor: number;
  final_cartao: string | null;
  simulado: boolean;
  criado_em: string;
}

export async function planos(): Promise<PlanoVenda[]> {
  const { data, error } = await requireSupabase()
    .from("plano")
    .select("tier, nome, limite_padrao, preco_mensal, preco_tatuador_extra")
    .order("preco_mensal", { ascending: true });
  if (error) throw error;
  return (data ?? []) as PlanoVenda[];
}

export async function assinaturas(): Promise<AssinaturaEstudio[]> {
  const { data, error } = await requireSupabase()
    .from("assinatura")
    .select("id, tier, valor, status, criado_em, estudio(nome)")
    .order("criado_em", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((a) => {
    const e = a.estudio as unknown as { nome: string } | null;
    return { ...a, valor: Number(a.valor), estudio: e?.nome ?? "—" } as AssinaturaEstudio;
  });
}

export async function pagamentos(assinaturaId: string): Promise<PagamentoAssinatura[]> {
  const { data, error } = await requireSupabase()
    .from("pagamento")
    .select("id, metodo, status, valor, final_cartao, simulado, criado_em")
    .eq("assinatura_id", assinaturaId)
    .order("criado_em", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => ({ ...p, valor: Number(p.valor) })) as PagamentoAssinatura[];
}
