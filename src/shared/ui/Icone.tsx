import { Platform } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Rect } from "react-native-svg";
import { colors } from "../theme";

/**
 * Ícones de traço (24×24, traço 1,75) — os mesmos desenhos do menu da versão web
 * (frontend/src/components/Layout.jsx), em react-native-svg para web e Android.
 */
export type NomeIcone =
  | "painel"
  | "estudios"
  | "agenda"
  | "clientes"
  | "tatuadores"
  | "orcamentos"
  | "financeiro"
  | "caixa"
  | "relatorios"
  | "comissoes"
  | "estoque"
  | "marketing"
  | "configuracoes"
  | "notificacoes"
  | "avaliacoes"
  | "auditoria"
  | "sair"
  | "menu"
  | "fechar"
  | "tendencia"
  | "casa"
  | "usuarios"
  | "check"
  | "cartao"
  | "cadeado"
  | "cadeadoAberto";

/**
 * Ícone decorativo: o leitor de tela ignora (o texto ao lado já diz o que é).
 * Na web o Svg vira um <svg> comum, que só entende aria-hidden; no celular valem as props nativas.
 */
const ESCONDIDO_DO_LEITOR =
  Platform.OS === "web"
    ? { "aria-hidden": true }
    : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };

export function Icone({ nome, tamanho = 16, cor = colors.text3 }: { nome: NomeIcone; tamanho?: number; cor?: string }) {
  const p = { stroke: cor, strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" {...ESCONDIDO_DO_LEITOR}>
      {desenho(nome, p)}
    </Svg>
  );
}

type Tracos = { stroke: string; strokeWidth: number; strokeLinecap: "round"; strokeLinejoin: "round"; fill: string };

function desenho(nome: NomeIcone, p: Tracos) {
  switch (nome) {
    case "cadeado":
      return (
        <>
          <Rect x={4} y={11} width={16} height={10} rx={2} {...p} />
          <Path d="M8 11V7a4 4 0 0 1 8 0v4" {...p} />
        </>
      );
    case "cadeadoAberto":
      return (
        <>
          <Rect x={4} y={11} width={16} height={10} rx={2} {...p} />
          <Path d="M8 11V7a4 4 0 0 1 7.75-1.4" {...p} />
        </>
      );
    case "painel":
      return (
        <>
          <Rect x={3} y={3} width={7} height={7} rx={1} {...p} />
          <Rect x={14} y={3} width={7} height={7} rx={1} {...p} />
          <Rect x={3} y={14} width={7} height={7} rx={1} {...p} />
          <Rect x={14} y={14} width={7} height={7} rx={1} {...p} />
        </>
      );
    case "estudios":
    case "casa":
      return (
        <>
          <Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" {...p} />
          <Polyline points="9 22 9 12 15 12 15 22" {...p} />
        </>
      );
    case "agenda":
      return (
        <>
          <Rect x={3} y={4} width={18} height={18} rx={2} {...p} />
          <Line x1={16} y1={2} x2={16} y2={6} {...p} />
          <Line x1={8} y1={2} x2={8} y2={6} {...p} />
          <Line x1={3} y1={10} x2={21} y2={10} {...p} />
        </>
      );
    case "clientes":
    case "usuarios":
      return (
        <>
          <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" {...p} />
          <Circle cx={9} cy={7} r={4} {...p} />
          <Path d="M23 21v-2a4 4 0 0 0-3-3.87" {...p} />
          <Path d="M16 3.13a4 4 0 0 1 0 7.75" {...p} />
        </>
      );
    case "tatuadores":
      return (
        <>
          <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" {...p} />
          <Circle cx={12} cy={7} r={4} {...p} />
        </>
      );
    case "orcamentos":
      return (
        <>
          <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" {...p} />
          <Polyline points="14 2 14 8 20 8" {...p} />
          <Line x1={16} y1={13} x2={8} y2={13} {...p} />
          <Line x1={16} y1={17} x2={8} y2={17} {...p} />
        </>
      );
    case "financeiro":
      return (
        <>
          <Line x1={12} y1={1} x2={12} y2={23} {...p} />
          <Path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" {...p} />
        </>
      );
    case "caixa":
      return (
        <>
          <Rect x={2} y={7} width={20} height={14} rx={2} {...p} />
          <Path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" {...p} />
        </>
      );
    case "relatorios":
      return (
        <>
          <Line x1={18} y1={20} x2={18} y2={10} {...p} />
          <Line x1={12} y1={20} x2={12} y2={4} {...p} />
          <Line x1={6} y1={20} x2={6} y2={14} {...p} />
        </>
      );
    case "comissoes":
      return (
        <>
          <Line x1={19} y1={5} x2={5} y2={19} {...p} />
          <Circle cx={6.5} cy={6.5} r={2.5} {...p} />
          <Circle cx={17.5} cy={17.5} r={2.5} {...p} />
        </>
      );
    case "estoque":
      return (
        <Path
          d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
          {...p}
        />
      );
    case "marketing":
      return <Polyline points="22 12 18 12 15 21 9 3 6 12 2 12" {...p} />;
    case "configuracoes":
      return (
        <>
          <Circle cx={12} cy={12} r={3} {...p} />
          <Path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
            {...p}
          />
        </>
      );
    case "notificacoes":
      return (
        <>
          <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" {...p} />
          <Path d="M13.73 21a2 2 0 0 1-3.46 0" {...p} />
        </>
      );
    case "avaliacoes":
      return (
        <Path
          d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
          {...p}
        />
      );
    case "auditoria":
      return (
        <>
          <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" {...p} />
          <Polyline points="9 12 11 14 15 10" {...p} />
        </>
      );
    case "sair":
      return (
        <>
          <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...p} />
          <Polyline points="16 17 21 12 16 7" {...p} />
          <Line x1={21} y1={12} x2={9} y2={12} {...p} />
        </>
      );
    case "menu":
      return (
        <>
          <Line x1={3} y1={6} x2={21} y2={6} {...p} />
          <Line x1={3} y1={12} x2={21} y2={12} {...p} />
          <Line x1={3} y1={18} x2={21} y2={18} {...p} />
        </>
      );
    case "fechar":
      return (
        <>
          <Line x1={18} y1={6} x2={6} y2={18} {...p} />
          <Line x1={6} y1={6} x2={18} y2={18} {...p} />
        </>
      );
    case "tendencia":
      return (
        <>
          <Polyline points="23 6 13.5 15.5 8.5 10.5 1 18" {...p} />
          <Polyline points="17 6 23 6 23 12" {...p} />
        </>
      );
    case "check":
      return (
        <>
          <Path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" {...p} />
          <Polyline points="22 4 12 14.01 9 11.01" {...p} />
        </>
      );
    case "cartao":
      return (
        <>
          <Rect x={1} y={4} width={22} height={16} rx={2} {...p} />
          <Line x1={1} y1={10} x2={23} y2={10} {...p} />
        </>
      );
  }
}
