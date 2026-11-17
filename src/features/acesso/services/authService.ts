import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import type { MeuAcesso } from "../../../shared/domain/models";
import { requireSupabase, supabase } from "../../../shared/lib/supabase";

/** Autenticação pelo Supabase Auth. Senha e token nunca passam por outra camada. */

// Na web, o login com Google abre numa janela; ao voltar, esta chamada fecha a janela e devolve o resultado.
WebBrowser.maybeCompleteAuthSession();

export function authDisponivel() {
  return Boolean(supabase);
}

export async function entrar(email: string, senha: string, captchaToken?: string | null) {
  const { error } = await requireSupabase().auth.signInWithPassword({
    email: email.trim(),
    password: senha,
    options: captchaToken ? { captchaToken } : undefined,
  });
  if (error) throw error;
}

/**
 * Login com Google (OAuth + PKCE). Fica desligado até EXPO_PUBLIC_GOOGLE_LOGIN=true.
 * Não abre cadastro: com "Allow new users to sign up" desligado, só entra quem já tem
 * conta com o mesmo e-mail (o Supabase liga a identidade Google à conta existente).
 * Se a conta ativou o MFA, o código continua sendo pedido depois. Abre o Google numa janela (web) ou no navegador
 * do sistema (Android), sem sair da página — assim a sessão só em memória da web não se perde.
 * Devolve false se a pessoa desistir.
 */
export async function entrarComGoogle(): Promise<boolean> {
  const db = requireSupabase();
  const redirectTo = Linking.createURL("auth/callback");
  const { data, error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) throw error ?? new Error("OAuth indisponível");
  const resultado = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (resultado.type !== "success") return false;
  const url = new URL(resultado.url);
  const erroOAuth = url.searchParams.get("error_description");
  if (erroOAuth) throw new Error(erroOAuth);
  const codigo = url.searchParams.get("code");
  if (!codigo) throw new Error("Resposta de login inválida.");
  const { error: erroTroca } = await db.auth.exchangeCodeForSession(codigo);
  if (erroTroca) throw erroTroca;
  return true;
}

export async function sair() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function haSessao() {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

/** Avisa quando a sessão muda (login, logout, MFA). Fora do callback para não travar o cliente. */
export function aoMudarSessao(callback: () => void) {
  const sub = supabase?.auth.onAuthStateChange((evento) => {
    if (evento === "SIGNED_IN" || evento === "SIGNED_OUT" || evento === "MFA_CHALLENGE_VERIFIED") {
      setTimeout(callback, 0);
    }
  });
  return () => sub?.data.subscription.unsubscribe();
}

interface MeuAcessoBruto {
  usuario_id: string | null;
  nome: string | null;
  foto_path: string | null;
  perfil: MeuAcesso["perfil"];
  estudio_id: string | null;
  estudio_nome: string | null;
  tier: MeuAcesso["tier"];
  data_vencimento: string | null;
  motivo_bloqueio: string | null;
  mfa_exigido: boolean;
  mfa_ok: boolean;
}

/** Perfil, estúdio, bloqueio e MFA da conta logada, decididos no servidor. */
export async function carregarAcesso(): Promise<MeuAcesso | null> {
  const { data, error } = await requireSupabase().rpc("meu_acesso");
  if (error) throw error;
  const a = data as MeuAcessoBruto | null;
  if (!a) return null;
  return {
    usuarioId: a.usuario_id,
    nome: a.nome,
    fotoPath: a.foto_path,
    perfil: a.perfil,
    estudioId: a.estudio_id,
    estudioNome: a.estudio_nome,
    tier: a.tier,
    dataVencimento: a.data_vencimento,
    motivoBloqueio: a.motivo_bloqueio,
    mfaExigido: Boolean(a.mfa_exigido),
    mfaOk: Boolean(a.mfa_ok),
  };
}

// ---------------------------------------------------------------------------
// MFA (TOTP) — opcional: cada conta ativa em Configurações. Quem ativou
// precisa da sessão aal2 (o RLS confere); quem não ativou entra só com a senha.
// ---------------------------------------------------------------------------

/** Fator TOTP já confirmado da conta, se houver. */
export async function fatorTotpVerificado(): Promise<string | null> {
  const { data, error } = await requireSupabase().auth.mfa.listFactors();
  if (error) throw error;
  return data.totp.find((f) => f.status === "verified")?.id ?? null;
}

export interface CadastroTotp {
  fatorId: string;
  /** Chave para digitar no autenticador quando não der para ler o QR. */
  segredo: string;
  /** Link otpauth://: vira o QR code na tela e abre o autenticador direto no celular. */
  uri: string;
}

/** Começa o cadastro do autenticador (descarta tentativas antigas não confirmadas). */
export async function iniciarCadastroTotp(): Promise<CadastroTotp> {
  const db = requireSupabase();
  const { data: fatores, error: erroLista } = await db.auth.mfa.listFactors();
  if (erroLista) throw erroLista;
  for (const f of fatores.all.filter((x) => x.factor_type === "totp" && x.status !== "verified")) {
    await db.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await db.auth.mfa.enroll({ factorType: "totp", friendlyName: "Tatunix Pro" });
  if (error) throw error;
  return { fatorId: data.id, segredo: data.totp.secret, uri: data.totp.uri };
}

/** Confere o código de 6 dígitos; a sessão passa a ser aal2. */
export async function verificarTotp(fatorId: string, codigo: string) {
  const { error } = await requireSupabase().auth.mfa.challengeAndVerify({ factorId: fatorId, code: codigo.trim() });
  if (error) throw error;
}

/**
 * Desliga a verificação em duas etapas da própria conta (remove os fatores TOTP).
 * O Supabase só aceita numa sessão aal2, ou seja, depois de ter digitado o código.
 */
export async function desativarTotp() {
  const db = requireSupabase();
  const { data, error } = await db.auth.mfa.listFactors();
  if (error) throw error;
  for (const f of data.all.filter((x) => x.factor_type === "totp")) {
    const { error: e } = await db.auth.mfa.unenroll({ factorId: f.id });
    if (e) throw e;
  }
}
