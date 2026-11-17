import type { StatusOrcamento } from "../../../shared/domain/models";

/**
 * Fluxo do orçamento (o banco é quem garante; aqui só decide o que mostrar):
 *   PENDENTE ──aprovar──> APROVADO
 *   PENDENTE ──negar────> NEGADO
 *   PENDENTE ──revisão──> CONTRAPROPOSTA ──reenviar──> PENDENTE
 *   PENDENTE | CONTRAPROPOSTA ──cancelar──> CANCELADO
 */
export function tatuadorPodeAlterar(status: StatusOrcamento): boolean {
  return status === "PENDENTE" || status === "CONTRAPROPOSTA";
}

export function estudioPodeDecidir(status: StatusOrcamento): boolean {
  return status === "PENDENTE";
}

export const NOME_STATUS_ORCAMENTO: Record<StatusOrcamento, string> = {
  PENDENTE: "Aguardando o estúdio",
  CONTRAPROPOSTA: "Revisão pedida",
  APROVADO: "Aprovado",
  NEGADO: "Negado",
  CANCELADO: "Cancelado",
};

export interface DadosOrcamento {
  clienteNome: string;
  descricao: string;
  localCorpo: string;
  larguraCm: number | null;
  alturaCm: number | null;
  valorProposto: number | null;
  prazoEstimado: string;
  observacaoTatuador: string;
}

/** Problema no formulário do orçamento, ou nulo. */
export function problemaNoOrcamento(d: DadosOrcamento): string | null {
  if (!d.clienteNome.trim()) return "Informe o nome do cliente.";
  if (!d.descricao.trim()) return "Descreva a tatuagem.";
  if (d.descricao.trim().length > 500) return "A descrição deve ter até 500 caracteres.";
  if (!d.prazoEstimado.trim()) return "Informe o prazo estimado (ex.: 2 sessões).";
  for (const [n, nome] of [
    [d.larguraCm, "largura"],
    [d.alturaCm, "altura"],
  ] as const) {
    if (n !== null && (Number.isNaN(n) || n <= 0)) return `A ${nome} deve ser um número maior que zero.`;
  }
  if (d.valorProposto !== null && (Number.isNaN(d.valorProposto) || d.valorProposto < 0)) {
    return "Valor inválido.";
  }
  return null;
}
