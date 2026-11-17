/**
 * Converte erros técnicos em mensagens seguras, sem expor SQL, tokens,
 * códigos internos ou stack traces. Módulo puro para ser testável.
 */

export const SERVICO_INDISPONIVEL =
  "O serviço está temporariamente indisponível. Tente novamente mais tarde ou fale com o suporte.";

function partes(erro: unknown): { message: string; code: string } {
  if (erro && typeof erro === "object") {
    const { message, code } = erro as { message?: unknown; code?: unknown };
    return {
      message: typeof message === "string" ? message : "",
      code: typeof code === "string" ? code : "",
    };
  }
  return { message: String(erro ?? ""), code: "" };
}

export function mensagemAmigavel(erro: unknown): string {
  const { message, code } = partes(erro);
  if (message === "SUPABASE_NAO_CONFIGURADO") {
    return "Aplicativo sem configuração do servidor. Preencha o arquivo .env e reinicie.";
  }
  // Regras de negócio do banco: "REGRA: texto para o usuário".
  const regra = /REGRA:\s*(.+)/.exec(message);
  if (regra) return regra[1].trim();
  if (/invalid login credentials/i.test(message)) return "E-mail ou senha incorretos.";
  if (/signups? not allowed|user not found|identity.*not.*(found|linked)/i.test(message)) {
    return "Esta conta Google não tem acesso ao Tatunix Pro. Peça ao seu estúdio para cadastrar este e-mail.";
  }
  if (/captcha/i.test(message)) return "Não foi possível confirmar que você não é um robô. Tente de novo.";
  if (/email not confirmed/i.test(message)) return "Confirme seu e-mail antes de entrar.";
  if (/rate limit|too many/i.test(message) || code === "over_request_rate_limit") {
    return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  }
  if (/invalid totp|invalid mfa|code.*(invalid|expired)/i.test(message) || code === "mfa_verification_failed") {
    return "Código inválido ou expirado. Confira o aplicativo autenticador.";
  }
  if (/exclusion constraint|agendamento_sem_conflito/i.test(message) || code === "23P01") {
    return "Já existe um agendamento nesse horário para este tatuador.";
  }
  if (/network|fetch/i.test(message)) return "Sem conexão. Verifique sua internet e tente novamente.";
  if (/permission denied|row-level security/i.test(message) || code === "42501") {
    return "Você não tem permissão para esta ação.";
  }
  if (/schema cache|does not exist/i.test(message)) return SERVICO_INDISPONIVEL;
  return "Não foi possível concluir agora. Tente novamente.";
}
