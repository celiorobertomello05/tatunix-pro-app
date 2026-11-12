// Edge Function "contas": operações que precisam da service_role (Supabase Auth admin).
//
// A service_role existe SÓ aqui, no servidor (variável de ambiente do Supabase); nunca no app.
// Quem chama é identificado pelo próprio token (RPC meu_acesso): perfil, estúdio, bloqueio e MFA
// vêm do banco, nunca do corpo da requisição.
//
// Ações:
//   SUPER_ADMIN: criar_estudio, resetar_senha e resetar_mfa (admin de estúdio)
//   ADMIN:       criar_acesso_tatuador, resetar_senha e resetar_mfa (tatuador do estúdio),
//                desligar_tatuador, reativar_tatuador
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const SENHA_MINIMA = 10;
const TIERS = ["STARTER", "PRO", "PREMIUM"];

/**
 * CORS: em produção, defina TATUNIX_ORIGENS (ex.: "https://app.tatunix.com.br,https://tatunix.vercel.app")
 * nos segredos da função. Sem ela (desenvolvimento), aceita qualquer origem — o acesso continua
 * dependendo do token do usuário. O app Android não envia Origin, então não é afetado.
 */
const ORIGENS = (Deno.env.get("TATUNIX_ORIGENS") ?? "")
  .split(",")
  .map((o: string) => o.trim())
  .filter(Boolean);

function corsPara(req: Request): Record<string, string> {
  const origem = req.headers.get("Origin") ?? "";
  const permitida = ORIGENS.length === 0 ? "*" : ORIGENS.includes(origem) ? origem : ORIGENS[0];
  return {
    "Access-Control-Allow-Origin": permitida,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

class Regra extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

function resposta(cors: Record<string, string>, corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" },
  });
}

interface Acesso {
  usuario_id: string;
  perfil: "SUPER_ADMIN" | "ADMIN" | "TATUADOR" | null;
  estudio_id: string | null;
  motivo_bloqueio: string | null;
  mfa_ok: boolean;
}

type Corpo = Record<string, unknown>;

function texto(corpo: Corpo, campo: string, obrigatorio = true, max = 150): string {
  const v = corpo[campo];
  if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) {
    if (obrigatorio) throw new Regra(`Campo obrigatório: ${campo}.`);
    return "";
  }
  if (typeof v !== "string" || v.trim().length > max) throw new Regra(`Campo inválido: ${campo}.`);
  return v.trim();
}

function email(corpo: Corpo): string {
  const v = texto(corpo, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Regra("E-mail inválido.");
  return v;
}

function senha(corpo: Corpo, campo = "senha"): string {
  const v = corpo[campo];
  if (typeof v !== "string" || v.length < SENHA_MINIMA || v.length > 72) {
    throw new Regra(`A senha deve ter de ${SENHA_MINIMA} a 72 caracteres.`);
  }
  return v;
}

function uuid(corpo: Corpo, campo: string): string {
  const v = corpo[campo];
  if (typeof v !== "string" || !/^[0-9a-f-]{36}$/i.test(v)) throw new Regra(`Campo inválido: ${campo}.`);
  return v;
}

/** Cria a conta no Auth já confirmada; a senha inicial é definida por quem cria. */
async function criarConta(admin: SupabaseClient, mail: string, pass: string, nome: string) {
  const { data, error } = await admin.auth.admin.createUser({
    email: mail,
    password: pass,
    email_confirm: true,
    user_metadata: { nome },
  });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) throw new Regra("Já existe uma conta com este e-mail.", 409);
    if (/password/i.test(error.message)) throw new Regra("Senha recusada: use uma senha mais forte.");
    throw error;
  }
  return data.user.id;
}

async function auditar(admin: SupabaseClient, quem: Acesso, estudio: string | null, acao: string, tabela: string, id: string) {
  await admin.rpc("servidor_registrar_auditoria", {
    p_usuario_id: quem.usuario_id,
    p_perfil: quem.perfil,
    p_estudio_id: estudio,
    p_acao: acao,
    p_tabela: tabela,
    p_registro_id: id,
  });
}

/** SUPER_ADMIN gerencia admins; ADMIN gerencia os tatuadores do próprio estúdio. */
function podeGerenciar(
  quem: Acesso,
  alvo: { perfil: string; estudio_id: string | null } | null,
): alvo is { id: string; perfil: string; estudio_id: string | null } {
  return Boolean(
    alvo &&
      ((quem.perfil === "SUPER_ADMIN" && alvo.perfil === "ADMIN") ||
        (quem.perfil === "ADMIN" && alvo.perfil === "TATUADOR" && alvo.estudio_id === quem.estudio_id)),
  );
}

/** Tatuador do estúdio do admin (de outro estúdio = "não encontrado"). */
async function tatuadorDoEstudio(admin: SupabaseClient, quem: Acesso, id: string) {
  const { data } = await admin
    .from("tatuador")
    .select("id, estudio_id, usuario_id, nome, ativo")
    .eq("id", id)
    .eq("estudio_id", quem.estudio_id!)
    .maybeSingle();
  if (!data) throw new Regra("Tatuador não encontrado.", 404);
  return data as { id: string; estudio_id: string; usuario_id: string | null; nome: string; ativo: boolean };
}

async function executar(admin: SupabaseClient, quem: Acesso, corpo: Corpo) {
  const acao = corpo.acao;

  // ------------------------------------------------------------- SUPER_ADMIN
  if (acao === "criar_estudio") {
    if (quem.perfil !== "SUPER_ADMIN") throw new Regra("Sem permissão.", 403);
    const estudio = (corpo.estudio ?? {}) as Corpo;
    const adm = (corpo.admin ?? {}) as Corpo;
    const tier = texto(estudio, "tier", true, 20).toUpperCase();
    if (!TIERS.includes(tier)) throw new Regra("Plano inválido. Use STARTER, PRO ou PREMIUM.");
    const limite = estudio.limite_tatuadores;
    if (limite !== undefined && limite !== null && (!Number.isInteger(limite) || (limite as number) < 0 || (limite as number) > 999)) {
      throw new Regra("Limite de tatuadores inválido.");
    }
    const nomeAdmin = texto(adm, "nome");
    const mailAdmin = email(adm);
    const senhaAdmin = senha(adm);

    const { data: estudioId, error } = await admin.rpc("servidor_criar_estudio", {
      p_nome: texto(estudio, "nome"),
      p_email: texto(estudio, "email", false),
      p_telefone: texto(estudio, "telefone", false, 20),
      p_tier: tier,
      p_periodicidade: texto(estudio, "periodicidade", true, 20),
      p_limite: (limite as number | null | undefined) ?? null,
    });
    if (error) throw error;

    let usuarioId: string | null = null;
    try {
      usuarioId = await criarConta(admin, mailAdmin, senhaAdmin, nomeAdmin);
      const { error: e2 } = await admin
        .from("perfil_usuario")
        .insert({ id: usuarioId, estudio_id: estudioId, nome: nomeAdmin, perfil: "ADMIN" });
      if (e2) throw e2;
    } catch (e) {
      // Desfaz o que foi criado para não deixar estúdio sem dono nem conta sem perfil.
      if (usuarioId) await admin.auth.admin.deleteUser(usuarioId);
      await admin.from("estudio").delete().eq("id", estudioId);
      throw e;
    }
    await auditar(admin, quem, estudioId as string, "CRIAR_ESTUDIO_E_ADMIN", "estudio", estudioId as string);
    return { estudio_id: estudioId, usuario_id: usuarioId };
  }

  // ------------------------------------------------------------- ADMIN
  if (acao === "criar_acesso_tatuador") {
    if (quem.perfil !== "ADMIN") throw new Regra("Sem permissão.", 403);
    const t = await tatuadorDoEstudio(admin, quem, uuid(corpo, "tatuador_id"));
    if (!t.ativo) throw new Regra("Reative o tatuador antes de criar o acesso.");
    if (t.usuario_id) throw new Regra("Este tatuador já tem acesso ao sistema.", 409);
    const usuarioId = await criarConta(admin, email(corpo), senha(corpo), t.nome);
    try {
      const { error: e1 } = await admin
        .from("perfil_usuario")
        .insert({ id: usuarioId, estudio_id: t.estudio_id, nome: t.nome, perfil: "TATUADOR" });
      if (e1) throw e1;
      const { error: e2 } = await admin.from("tatuador").update({ usuario_id: usuarioId }).eq("id", t.id);
      if (e2) throw e2;
    } catch (e) {
      await admin.auth.admin.deleteUser(usuarioId);
      throw e;
    }
    await auditar(admin, quem, t.estudio_id, "CRIAR_ACESSO_TATUADOR", "tatuador", t.id);
    return { usuario_id: usuarioId };
  }

  if (acao === "desligar_tatuador" || acao === "reativar_tatuador") {
    if (quem.perfil !== "ADMIN") throw new Regra("Sem permissão.", 403);
    const t = await tatuadorDoEstudio(admin, quem, uuid(corpo, "tatuador_id"));
    const ativo = acao === "reativar_tatuador";
    const { error } = await admin.from("tatuador").update({ ativo }).eq("id", t.id);
    if (error) throw error; // limite do plano é checado por trigger ao reativar
    if (t.usuario_id) {
      const { error: e2 } = await admin.from("perfil_usuario").update({ ativo }).eq("id", t.usuario_id);
      if (e2) throw e2;
      if (!ativo) await admin.rpc("servidor_encerrar_sessoes", { p_usuario_id: t.usuario_id });
    }
    await auditar(admin, quem, t.estudio_id, ativo ? "REATIVAR_TATUADOR" : "DESLIGAR_TATUADOR", "tatuador", t.id);
    return { ok: true };
  }

  // ------------------------------------------------------------- ambos
  if (acao === "resetar_senha") {
    const alvoId = uuid(corpo, "usuario_id");
    const nova = senha(corpo, "nova_senha");
    const { data: alvo } = await admin
      .from("perfil_usuario")
      .select("id, estudio_id, perfil")
      .eq("id", alvoId)
      .maybeSingle();
    if (!podeGerenciar(quem, alvo)) throw new Regra("Usuário não encontrado.", 404);
    const { error } = await admin.auth.admin.updateUserById(alvoId, { password: nova });
    if (error) throw new Regra("Senha recusada: use uma senha mais forte.");
    await admin.rpc("servidor_encerrar_sessoes", { p_usuario_id: alvoId });
    await auditar(admin, quem, alvo.estudio_id, "RESETAR_SENHA", "perfil_usuario", alvoId);
    return { ok: true };
  }

  // ------------------------------------------------------------- ambos
  // Perdeu o celular: remove os fatores TOTP; no próximo login a pessoa cadastra outro.
  // SUPER_ADMIN → admins; ADMIN → tatuadores do próprio estúdio (mesma regra do resetar_senha).
  if (acao === "resetar_mfa") {
    const alvoId = uuid(corpo, "usuario_id");
    const { data: alvo } = await admin.from("perfil_usuario").select("id, estudio_id, perfil").eq("id", alvoId).maybeSingle();
    if (!podeGerenciar(quem, alvo)) throw new Regra("Usuário não encontrado.", 404);
    const { data: fatores, error } = await admin.auth.admin.mfa.listFactors({ userId: alvoId });
    if (error) throw error;
    for (const f of fatores.factors) {
      const { error: e2 } = await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: alvoId });
      if (e2) throw e2;
    }
    await admin.rpc("servidor_encerrar_sessoes", { p_usuario_id: alvoId });
    await auditar(admin, quem, alvo.estudio_id, "RESETAR_MFA", "perfil_usuario", alvoId);
    return { removidos: fatores.factors.length };
  }

  throw new Regra("Ação desconhecida.");
}

Deno.serve(async (req: Request) => {
  const cors = corsPara(req);
  const responder = (corpo: unknown, status = 200) => resposta(cors, corpo, status);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ message: "Método não permitido." }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const authorization = req.headers.get("Authorization") ?? "";
  try {
    // Quem está pedindo: decidido pelo banco a partir do token do próprio usuário.
    const comoUsuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    });
    const { data: acesso, error: erroAcesso } = await comoUsuario.rpc("meu_acesso");
    const quem = acesso as Acesso | null;
    if (erroAcesso || !quem?.usuario_id) return responder({ message: "Sessão inválida. Entre novamente." }, 401);
    if (quem.motivo_bloqueio) return responder({ message: quem.motivo_bloqueio }, 403);
    if (!quem.mfa_ok) return responder({ message: "Confirme a verificação em duas etapas." }, 403);

    const corpo = (await req.json().catch(() => null)) as Corpo | null;
    if (!corpo || typeof corpo !== "object") return responder({ message: "Requisição inválida." }, 400);

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return responder(await executar(admin, quem, corpo));
  } catch (e) {
    if (e instanceof Regra) return responder({ message: e.message }, e.status);
    const msg = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
    const regra = /REGRA:\s*(.+)/.exec(msg);
    if (regra) return responder({ message: regra[1] }, 400);
    console.error("contas: erro inesperado", msg);
    return responder({ message: "Não foi possível concluir agora. Tente novamente." }, 500);
  }
});
