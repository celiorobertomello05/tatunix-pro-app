import { View } from "react-native";
import { nomeDoMes, somarMeses } from "../domain/financeiro";
import type { Mes } from "../domain/financeiro";
import { colors, radius, spacing } from "../../../shared/theme";
import { BotaoPequeno, Txt } from "../../../shared/ui";

/** Navegação entre meses (usada no financeiro e no caixa). */
export function SeletorMes({ mes, aoMudar, atual }: { mes: Mes; aoMudar: (m: Mes) => void; atual: Mes }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
      <BotaoPequeno titulo="◀" onPress={() => aoMudar(somarMeses(mes, -1))} />
      <Txt variante="rotulo" cor={colors.text}>{nomeDoMes(mes)}</Txt>
      <BotaoPequeno titulo="▶" onPress={() => aoMudar(somarMeses(mes, 1))} />
      <BotaoPequeno titulo="Mês atual" tom="primary" onPress={() => aoMudar(atual)} />
    </View>
  );
}

/** Barra de progresso de meta (0 a 1). */
export function BarraMeta({ titulo, realizado, meta, progresso }: { titulo: string; realizado: string; meta: string; progresso: number }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
        <Txt variante="rotulo">{titulo}</Txt>
        <Txt variante="legenda">
          {realizado} de {meta} ({Math.round(progresso * 100)}%)
        </Txt>
      </View>
      <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: "hidden" }}>
        <View
          style={{
            width: `${Math.round(progresso * 100)}%`,
            height: "100%",
            borderRadius: radius.pill,
            backgroundColor: progresso >= 1 ? colors.success : colors.primary,
          }}
        />
      </View>
    </View>
  );
}
