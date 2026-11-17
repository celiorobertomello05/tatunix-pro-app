import type { Periodicidade, Tier } from "../../../shared/domain/models";
import { requireSupabase } from "../../../shared/lib/supabase";

/**
 * Chamadas à Edge Function "contas" (criar contas, resetar senha, desligar tatuador).
 * A service_role fica só no servidor; aqui vai apenas o token do usuário logado.
 */
async function chamar<T>(corpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke("contas", { body: corpo });
  if (error) {
    // A função devolve { message } com texto para o usuário; repassa como erro de regra.
    const contexto = (error as { context?: Response }).context;
    const detalhe = contexto ? await contexto.json().catch(() => null) : null;
    const mensagem = detalhe && typeof detalhe.message === "string" ? detalhe.message : null;
    throw new Error(mensagem ? `REGRA: ${mensagem}` : error.message);
  }
  return data as T;
}

export interface NovoEstudio {
  nome: string;
  email: string;
  telefone: string;
  tier: Tier;
  periodicidade: Periodicidade;
  limiteTatuadores: number | null;
  adminNome: string;
  adminEmail: string;
  adminSenha: string;
}

export function criarEstudioComAdmin(e: NovoEstudio) {
  return chamar<{ estudio_id: string }>({
    acao: "criar_estudio",
    estudio: {
      nome: e.nome,
      email: e.email,
      telefone: e.telefone,
      tier: e.tier,
      periodicidade: e.periodicidade,
      limite_tatuadores: e.limiteTatuadores,
    },
    admin: { nome: e.adminNome, email: e.adminEmail, senha: e.adminSenha },
  });
}

export function criarAcessoTatuador(tatuadorId: string, email: string, senha: string) {
  return chamar({ acao: "criar_acesso_tatuador", tatuador_id: tatuadorId, email, senha });
}

export function resetarSenha(usuarioId: string, novaSenha: string) {
  return chamar({ acao: "resetar_senha", usuario_id: usuarioId, nova_senha: novaSenha });
}

export function desligarTatuador(tatuadorId: string) {
  return chamar({ acao: "desligar_tatuador", tatuador_id: tatuadorId });
}

export function reativarTatuador(tatuadorId: string) {
  return chamar({ acao: "reativar_tatuador", tatuador_id: tatuadorId });
}

/** Celular perdido: SUPER_ADMIN reseta o do admin; ADMIN, o do tatuador. A pessoa cadastra outro no próximo login. */
export function resetarMfa(usuarioId: string) {
  return chamar<{ removidos: number }>({ acao: "resetar_mfa", usuario_id: usuarioId });
}
