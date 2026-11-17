import { PLANOS } from "../../acesso/domain/acesso";
import type { Periodicidade, Tier } from "../../../shared/domain/models";

/** Opções de plano e de cobrança mostradas nos formulários de estúdio. */
export const OPCOES_TIER = (Object.keys(PLANOS) as Tier[]).map((t) => ({
  valor: t,
  texto: `${PLANOS[t].nome} · R$ ${PLANOS[t].precoMensal}`,
}));

export const OPCOES_PERIODO: { valor: Periodicidade; texto: string }[] = [
  { valor: "MENSAL", texto: "Mensal" },
  { valor: "TRIMESTRAL", texto: "Trimestral" },
  { valor: "SEMESTRAL", texto: "Semestral" },
  { valor: "ANUAL", texto: "Anual" },
];
