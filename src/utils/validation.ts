/** Validações de formulário (para a experiência do usuário; o servidor valida de novo). */

export const SENHA_MINIMA = 10;

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function codigoTotpValido(codigo: string): boolean {
  return /^\d{6}$/.test(codigo.trim());
}

export function formatarMoeda(valor: number | null | undefined): string {
  const n = Number(valor ?? 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatarData(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [ano, mes, dia] = iso.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

export function formatarHora(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
}

/** Valida a nova senha e a confirmação; devolve a mensagem de erro ou nulo. */
export function problemaNaSenha(senha: string, confirmacao?: string): string | null {
  if (senha.length < SENHA_MINIMA) return `A senha deve ter pelo menos ${SENHA_MINIMA} caracteres.`;
  if (senha.length > 72) return "A senha deve ter no máximo 72 caracteres.";
  if (confirmacao !== undefined && senha !== confirmacao) return "As senhas não conferem.";
  return null;
}

/** Converte texto digitado ("12,5" ou "12.5") em número; vazio vira nulo. */
export function numeroOuNulo(texto: string): number | null {
  const limpo = texto.trim().replace(",", ".");
  if (!limpo) return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : NaN;
}
