/** Regras puras da assinatura (planos, cadastro e pagamento SIMULADO). Sem React nem Supabase. */

export type TierPlano = "STARTER" | "PRO" | "PREMIUM";
export type MetodoCartao = "CARTAO_CREDITO" | "CARTAO_DEBITO";
export type MetodoPagamento = "PIX" | MetodoCartao;

export interface PlanoVenda {
  tier: TierPlano;
  nome: string;
  limite_padrao: number;
  preco_mensal: number;
  preco_tatuador_extra: number;
}

export interface CadastroAssinante {
  plano: TierPlano;
  estudio: { nome: string; telefone: string };
  admin: { nome: string; email: string; senha: string };
}

export interface AssinaturaCriada {
  assinatura_id: string;
  tier: TierPlano;
  valor: number;
}

export interface ResultadoPagamento {
  status: "APROVADO" | "RECUSADO";
  vencimento?: string;
  mensagem?: string;
}

export const SUPORTE = {
  email: "suporte@tatunix.app",
  whatsapp: "(11) 90000-0000",
  horario: "Segunda a sexta, das 9h às 18h",
};

export function textoLimite(limite: number): string {
  return limite === 1 ? "1 tatuador" : `${limite} tatuadores`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Devolve a primeira mensagem de erro do formulário de cadastro, ou null se estiver tudo certo. */
export function problemaNoCadastro(c: CadastroAssinante, confirmacao: string): string | null {
  const nomeEstudio = c.estudio.nome.trim();
  if (!nomeEstudio || nomeEstudio.length > 150) return "Informe o nome do estúdio.";
  if (c.estudio.telefone.trim().length > 20) return "Telefone muito longo.";
  const nome = c.admin.nome.trim();
  if (!nome || nome.length > 150) return "Informe o seu nome.";
  if (!EMAIL.test(c.admin.email.trim())) return "Digite um e-mail válido";
  if (c.admin.senha.length < 10 || c.admin.senha.length > 72) return "A senha deve ter de 10 a 72 caracteres.";
  if (c.admin.senha !== confirmacao) return "A confirmação da senha não confere";
  return null;
}

export function normalizarCadastro(c: CadastroAssinante): CadastroAssinante {
  return {
    plano: c.plano,
    estudio: { nome: c.estudio.nome.trim(), telefone: c.estudio.telefone.trim() },
    admin: { nome: c.admin.nome.trim(), email: c.admin.email.trim().toLowerCase(), senha: c.admin.senha },
  };
}

export function soDigitos(texto: string): string {
  return texto.replace(/\D/g, "");
}

/** Algoritmo de Luhn (dígito verificador do cartão). */
export function luhnValido(numero: string): boolean {
  const d = soDigitos(numero);
  if (d.length < 13 || d.length > 19) return false;
  let soma = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    soma += n;
  }
  return soma % 10 === 0;
}

/** Validade MM/AA ainda não vencida (vale até o fim do mês). */
export function problemaNaValidade(validade: string, agora: Date = new Date()): string | null {
  const m = /^(\d{2})\/(\d{2})$/.exec(validade.trim());
  if (!m) return "Digite a validade como MM/AA";
  const mes = Number(m[1]);
  const ano = 2000 + Number(m[2]);
  if (mes < 1 || mes > 12) return "Digite a validade como MM/AA";
  const fimDoMes = new Date(ano, mes, 1);
  return fimDoMes <= agora ? "Cartão vencido" : null;
}

export interface DadosCartao {
  nome: string;
  numero: string;
  validade: string;
  cvv: string;
}

export function problemaNoCartao(c: DadosCartao, agora: Date = new Date()): string | null {
  const nome = c.nome.trim();
  if (!nome || nome.length > 60) return "Digite o nome como está no cartão";
  if (!luhnValido(c.numero)) return "Número do cartão inválido.";
  const v = problemaNaValidade(c.validade, agora);
  if (v) return v;
  if (!/^\d{3,4}$/.test(c.cvv)) return "O código de segurança tem 3 ou 4 números";
  return null;
}

/** Só os 4 últimos dígitos saem do aparelho; número, validade e CVV ficam aqui. */
export function finalDoCartao(numero: string): string {
  return soDigitos(numero).slice(-4);
}

/** Formata a digitação da validade como MM/AA. */
export function mascaraValidade(texto: string): string {
  const d = soDigitos(texto).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

/** Agrupa o número do cartão de 4 em 4. */
export function mascaraCartao(texto: string): string {
  return soDigitos(texto).slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");
}
