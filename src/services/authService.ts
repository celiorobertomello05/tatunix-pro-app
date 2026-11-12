import type { MeuAcesso } from "../domain/models";
import { requireSupabase, supabase } from "../lib/supabase";

/** Autenticação pelo Supabase Auth. Senha e token nunca passam por outra camada. */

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
// MFA (TOTP) — obrigatório para ADMIN e SUPER_ADMIN; o RLS exige sessão aal2.
// ---------------------------------------------------------------------------

/** Fator TOTP já confirmado da conta, se houver. */
export async function fatorTotpVerificado(): Promise<string | null> {
  const { data, error } = await requireSupabase().auth.mfa.listFactors();
  if (error) throw error;
  return data.totp.find((f) => f.status === "verified")?.id ?? null;
}

export interface CadastroTotp {
  fatorId: string;
  /** SVG do QR code para o aplicativo autenticador. */
  qrSvg: string;
  /** Chave para digitar no autenticador quando não der para ler o QR. */
  segredo: string;
  /** Link otpauth:// que abre o autenticador direto no celular. */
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
  return { fatorId: data.id, qrSvg: svgDoDataUri(data.totp.qr_code), segredo: data.totp.secret, uri: data.totp.uri };
}

/** Confere o código de 6 dígitos; a sessão passa a ser aal2. */
export async function verificarTotp(fatorId: string, codigo: string) {
  const { error } = await requireSupabase().auth.mfa.challengeAndVerify({ factorId: fatorId, code: codigo.trim() });
  if (error) throw error;
}

function svgDoDataUri(qr: string): string {
  const virgula = qr.indexOf(",");
  if (!qr.startsWith("data:") || virgula < 0) return qr;
  const corpo = qr.slice(virgula + 1);
  return qr.slice(0, virgula).endsWith(";base64") ? atob(corpo) : decodeURIComponent(corpo);
}
