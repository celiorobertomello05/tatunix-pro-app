import type { StatusAgendamento } from "./models";

/**
 * Regras de data e hora da agenda. O estúdio trabalha no horário de Brasília
 * (UTC−3, sem horário de verão desde 2019); o banco guarda timestamptz.
 */
export const FUSO = "America/Sao_Paulo";
const OFFSET = "-03:00";

/** Data de hoje em São Paulo, no formato AAAA-MM-DD. */
export function hojeSP(agora: Date = new Date()): string {
  return agora.toLocaleDateString("en-CA", { timeZone: FUSO });
}

export function dataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const d = new Date(`${data}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === data;
}

export function horaValida(hora: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}

/** Junta data (AAAA-MM-DD) e hora (HH:MM) de São Paulo num instante ISO. */
export function instante(data: string, hora: string): string {
  return `${data}T${hora}:00${OFFSET}`;
}

/** Soma dias a uma data AAAA-MM-DD. */
export function somarDias(data: string, dias: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Início e fim (exclusivo) do dia em São Paulo, para filtrar no banco. */
export function limitesDoDia(data: string): { inicio: string; fim: string } {
  return { inicio: instante(data, "00:00"), fim: instante(somarDias(data, 1), "00:00") };
}

/** Data e hora de São Paulo a partir de um instante ISO. */
export function partesSP(iso: string): { data: string; hora: string } {
  const d = new Date(iso);
  return {
    data: d.toLocaleDateString("en-CA", { timeZone: FUSO }),
    hora: d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: FUSO }),
  };
}

/** Problema no horário informado, ou nulo (o banco também confere fim > início e conflito). */
export function problemaNoHorario(data: string, horaInicio: string, horaFim: string): string | null {
  if (!dataValida(data)) return "Data inválida. Use AAAA-MM-DD.";
  if (!horaValida(horaInicio) || !horaValida(horaFim)) return "Hora inválida. Use HH:MM.";
  if (horaFim <= horaInicio) return "O horário de fim deve ser depois do início.";
  return null;
}

export const NOME_STATUS_AGENDA: Record<StatusAgendamento, string> = {
  AGENDADO: "Agendado",
  CONCLUIDO: "Concluído",
  CANCELADO: "Cancelado",
  FALTOU: "Faltou",
};

/** Data AAAA-MM-DD por extenso curto: "qua., 11/11". */
export function dataCurta(data: string): string {
  const d = new Date(`${data}T12:00:00Z`);
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" });
}
