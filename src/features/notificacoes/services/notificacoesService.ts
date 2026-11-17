import { requireSupabase, supabase } from "../../../shared/lib/supabase";

/** Notificações do usuário logado (o RLS entrega só as dele, inclusive no tempo real). */

export interface Notificacao {
  id: string;
  tipo: string;
  mensagem: string;
  lida: boolean;
  criadoEm: string;
}

export async function listarNotificacoes(): Promise<Notificacao[]> {
  const { data, error } = await requireSupabase()
    .from("notificacao")
    .select("id, tipo, mensagem, lida, criado_em")
    .order("criado_em", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((n) => ({ id: n.id, tipo: n.tipo, mensagem: n.mensagem, lida: n.lida, criadoEm: n.criado_em }));
}

export async function marcarComoLida(id: string) {
  const { error } = await requireSupabase().from("notificacao").update({ lida: true }).eq("id", id);
  if (error) throw error;
}

export async function marcarTodasComoLidas() {
  const { error } = await requireSupabase().from("notificacao").update({ lida: true }).eq("lida", false);
  if (error) throw error;
}

export async function contarNaoLidas(): Promise<number> {
  const { count, error } = await requireSupabase()
    .from("notificacao")
    .select("id", { count: "exact", head: true })
    .eq("lida", false);
  if (error) throw error;
  return count ?? 0;
}

/** Avisa quando chega ou muda uma notificação do usuário. Devolve a função que cancela. */
export function aoMudarNotificacoes(usuarioId: string, callback: () => void) {
  if (!supabase) return () => undefined;
  const canal = supabase
    .channel(`notificacoes-${usuarioId}-${Math.random().toString(36).slice(2, 8)}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "notificacao", filter: `usuario_destinatario_id=eq.${usuarioId}` },
      () => callback(),
    )
    .subscribe();
  return () => {
    void supabase?.removeChannel(canal);
  };
}
