/** Documentos e contatos: validação e formatação (sem dados reais em lugar nenhum). */

export function somenteDigitos(texto: string): string {
  return texto.replace(/\D/g, "");
}

/** CPF com dígitos verificadores corretos (aceita com ou sem pontuação). */
export function cpfValido(cpf: string): boolean {
  const d = somenteDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (base: string) => {
    const soma = base.split("").reduce((acc, n, i) => acc + Number(n) * (base.length + 1 - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(d.slice(0, 9)) === Number(d[9]) && digito(d.slice(0, 10)) === Number(d[10]);
}

export function formatarCpf(cpf: string): string {
  const d = somenteDigitos(cpf);
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : cpf;
}

/** Mostra só o final do CPF na tela (o completo só ao pedir, e a leitura fica no log). */
export function mascararCpf(cpf: string): string {
  const d = somenteDigitos(cpf);
  return d.length === 11 ? `***.***.${d.slice(6, 9)}-${d.slice(9)}` : "***";
}

/** Link do WhatsApp: só dígitos, com 55 na frente quando faltar (regra da versão Java). */
export function linkWhatsapp(telefone: string | null): string | null {
  if (!telefone) return null;
  let d = somenteDigitos(telefone);
  if (d.length < 10) return null;
  if (!(d.startsWith("55") && d.length >= 12)) d = `55${d}`;
  return `https://wa.me/${d}`;
}

/** Data de nascimento em DD/MM/AAAA para AAAA-MM-DD (ou nulo se vazia/ inválida). */
export function dataBrParaIso(texto: string): string | null | "invalida" {
  const t = texto.trim();
  if (!t) return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  if (!m) return "invalida";
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : "invalida";
}

export function dataIsoParaBr(iso: string | null): string {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}
