/**
 * Variáveis públicas do Expo (prefixo EXPO_PUBLIC_), lidas do arquivo .env.
 * Nunca coloque aqui chaves privadas como a service_role do Supabase:
 * tudo que começa com EXPO_PUBLIC_ é embutido no aplicativo.
 */
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export const env = {
  supabaseUrl,
  supabaseAnonKey,
  supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || "suporte@example.com",
  /** Chave PÚBLICA do Cloudflare Turnstile. Vazia = login sem CAPTCHA. */
  turnstileSiteKey: process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "",
  /** Domínio cadastrado no Turnstile, usado pela WebView no Android. */
  /** Botão "Entrar com Google". Só ligue depois de configurar o provedor no Supabase (docs/plano.md, etapa 6). */
  googleLogin: process.env.EXPO_PUBLIC_GOOGLE_LOGIN === "true",
  /**
   * Opções de verificação em duas etapas (ativar em Configurações, resetar autenticador).
   * Ligado por padrão; EXPO_PUBLIC_MFA=false esconde tudo de autenticador (versão de teste). O banco continua
   * exigindo o código de quem já tiver um autenticador cadastrado.
   */
  mfa: process.env.EXPO_PUBLIC_MFA !== "false",
  turnstileBaseUrl: process.env.EXPO_PUBLIC_TURNSTILE_BASE_URL?.trim() || "https://localhost",
};

export const isSupabaseConfigured =
  /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(supabaseUrl) && supabaseAnonKey.length > 20;
