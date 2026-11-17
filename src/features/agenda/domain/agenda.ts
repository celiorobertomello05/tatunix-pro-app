import { dataValida, horaValida } from "../../../shared/domain/datas.ts";
import type { StatusAgendamento } from "../../../shared/domain/models";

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
