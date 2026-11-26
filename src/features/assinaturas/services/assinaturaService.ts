import { requireSupabase } from "../../../shared/lib/supabase";
import type {
  AssinaturaCriada,
  CadastroAssinante,
  MetodoCartao,
  PlanoVenda,
  ResultadoPagamento,
} from "../domain/assinatura";

/**
 * Assinatura pública pela Edge Function "assinatura" (quem assina ainda não tem conta).
 * O pagamento é SIMULADO: nenhum valor é cobrado e só os 4 últimos dígitos do cartão saem do app.
 */
async function chamar<T>(corpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke("assinatura", { body: corpo });
  if (error) {
    // A função devolve { message } com o motivo (ex.: "REGRA: ..."); mostra esse texto.
    const ctx = (error as { context?: Response }).context;
    const corpoErro = ctx && typeof ctx.json === "function" ? await ctx.json().catch(() => null) : null;
    const msg = corpoErro && typeof corpoErro.message === "string" ? corpoErro.message : null;
    throw new Error(msg ?? error.message);
  }
  return data as T;
}

export async function listarPlanos(): Promise<PlanoVenda[]> {
  const r = await chamar<{ planos: PlanoVenda[] }>({ acao: "listar_planos" });
  return r.planos.map((p) => ({ ...p, preco_mensal: Number(p.preco_mensal), preco_tatuador_extra: Number(p.preco_tatuador_extra) }));
}

export async function cadastrar(c: CadastroAssinante): Promise<AssinaturaCriada> {
  const r = await chamar<AssinaturaCriada>({ acao: "cadastrar", ...c });
  return { ...r, valor: Number(r.valor) };
}

export function gerarPix(assinaturaId: string) {
  return chamar<{ pagamento_id: string; codigo_pix: string }>({ acao: "gerar_pix", assinatura_id: assinaturaId });
}

export function confirmarPix(pagamentoId: string) {
  return chamar<ResultadoPagamento>({ acao: "confirmar_pix", pagamento_id: pagamentoId });
}

export function pagarCartao(assinaturaId: string, metodo: MetodoCartao, finalCartao: string) {
  return chamar<ResultadoPagamento>({
    acao: "pagar_cartao",
    assinatura_id: assinaturaId,
    metodo,
    final_cartao: finalCartao,
  });
}
