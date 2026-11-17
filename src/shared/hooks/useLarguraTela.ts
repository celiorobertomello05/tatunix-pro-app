import { useWindowDimensions } from "react-native";
import { BREAKPOINT_COMPACTO, BREAKPOINT_LARGO } from "../theme";

/**
 * Ponto único de decisão do layout responsivo (web e Android).
 * - `compacto`: celular em pé (< 600px) — cartões com menos respiro, linhas de tabela empilhadas,
 *   botões com área de toque maior.
 * - `largo`: computador/tablet deitado (≥ 900px) — mais respiro e o caminho da página na barra superior.
 */
export function useLarguraTela() {
  const { width } = useWindowDimensions();
  return { largura: width, compacto: width < BREAKPOINT_COMPACTO, largo: width >= BREAKPOINT_LARGO };
}
