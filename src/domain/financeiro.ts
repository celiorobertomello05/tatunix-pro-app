/** Regras puras de período e metas do financeiro. */

export interface Mes {
  ano: number;
  mes: number; // 1 a 12
}

const NOMES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function mesDaData(data: string): Mes {
  const [ano, mes] = data.split("-").map(Number);
  return { ano, mes };
}

export function somarMeses(m: Mes, n: number): Mes {
  const total = m.ano * 12 + (m.mes - 1) + n;
  return { ano: Math.floor(total / 12), mes: (total % 12) + 1 };
}

export function nomeDoMes(m: Mes): string {
  return `${NOMES[m.mes - 1]} de ${m.ano}`;
}

/** Primeiro e último dia do mês (AAAA-MM-DD), para o relatório. */
export function limitesDoMes(m: Mes): { inicio: string; fim: string } {
  const mm = String(m.mes).padStart(2, "0");
  const ultimo = new Date(Date.UTC(m.ano, m.mes, 0)).getUTCDate();
  return { inicio: `${m.ano}-${mm}-01`, fim: `${m.ano}-${mm}-${String(ultimo).padStart(2, "0")}` };
}

/** Progresso da meta entre 0 e 1 (limitado), ou nulo quando não há meta definida. */
export function progressoMeta(realizado: number, meta: number | null): number | null {
  if (meta === null || meta <= 0) return null;
  return Math.max(0, Math.min(1, realizado / meta));
}
