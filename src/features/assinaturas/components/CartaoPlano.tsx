import { StyleSheet, Text, View } from "react-native";
import { Botao, Txt } from "../../../shared/ui";
import { colors, fonts, radius, spacing } from "../../../shared/theme";
import { formatarMoeda } from "../../../shared/utils/validation";
import { textoLimite } from "../domain/assinatura";
import type { PlanoVenda } from "../domain/assinatura";

/** Cartão de um plano na vitrine. O PRO é destacado como "mais escolhido". */
export function CartaoPlano({ plano, aoAssinar }: { plano: PlanoVenda; aoAssinar: () => void }) {
  const destaque = plano.tier === "PRO";
  const beneficios = [
    `Até ${textoLimite(plano.limite_padrao)}`,
    `Tatuador extra: ${formatarMoeda(plano.preco_tatuador_extra)}/mês`,
    "Agenda e clientes",
    "Financeiro e orçamentos",
  ];
  return (
    <View style={[styles.cartao, destaque && styles.destaque]}>
      {destaque ? <Text style={styles.selo}>MAIS ESCOLHIDO</Text> : null}
      <Txt variante="subtitulo">{plano.nome}</Txt>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
        <Text style={styles.preco}>{formatarMoeda(plano.preco_mensal)}</Text>
        <Txt variante="legenda">por mês</Txt>
      </View>
      <View style={{ gap: 6 }}>
        {beneficios.map((b) => (
          <Txt key={b}>✓ {b}</Txt>
        ))}
      </View>
      <Botao titulo="ASSINAR" onPress={aoAssinar} variante={destaque ? "primario" : "secundario"} />
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    width: 280,
    maxWidth: "100%",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderMd,
    backgroundColor: colors.surface,
  },
  destaque: { borderWidth: 2, borderColor: colors.primary },
  selo: { color: colors.primary, fontSize: 11, letterSpacing: 1.5, fontFamily: fonts.regular },
  preco: { color: colors.primary, fontSize: 32, fontFamily: fonts.regular },
});
