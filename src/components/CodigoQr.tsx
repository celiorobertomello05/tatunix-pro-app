import { useMemo } from "react";
import Svg, { Path, Rect } from "react-native-svg";
import { caminhoQr } from "../domain/qr";

/**
 * QR code nítido: módulos quadrados sobre fundo branco com margem.
 * O tamanho final é um múltiplo exato do número de módulos, para cada módulo
 * ocupar pixels inteiros (sem borrar nem deformar).
 */
export function CodigoQr({ valor, tamanhoMaximo = 196 }: { valor: string; tamanhoMaximo?: number }) {
  const { tamanho: lado, d } = useMemo(() => caminhoQr(valor), [valor]);
  const pixel = Math.max(1, Math.floor(tamanhoMaximo / lado));
  const tamanho = pixel * lado;
  return (
    <Svg width={tamanho} height={tamanho} viewBox={`0 0 ${lado} ${lado}`} accessibilityLabel="QR code para o aplicativo autenticador">
      <Rect x={0} y={0} width={lado} height={lado} fill="#FFFFFF" />
      <Path d={d} fill="#000000" />
    </Svg>
  );
}
