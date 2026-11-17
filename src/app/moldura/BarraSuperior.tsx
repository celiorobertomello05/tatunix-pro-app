import { Pressable, StyleSheet, Text, View } from "react-native";
import { ALVO_TOQUE, colors, fonts, radius, spacing } from "../../shared/theme";
import { Icone } from "../../shared/ui/Icone";
import { Logo } from "../../shared/ui/Logo";

/**
 * Barra superior: só a logo do app e o sino de notificações (quem não tem notificações vê só a logo).
 * A conta e o botão Sair ficam em Configurações.
 */
export function BarraSuperior({
  naoLidas,
  compacto,
  aoAbrirNotificacoes,
}: {
  naoLidas: number | null;
  compacto: boolean;
  aoAbrirNotificacoes: () => void;
}) {
  return (
    <View style={[styles.topo, compacto ? styles.topoCompacto : null]}>
      <Logo variante="em-linha" />
      {naoLidas !== null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Notificações: ${naoLidas} não lidas`}
          onPress={aoAbrirNotificacoes}
          style={styles.sino}
        >
          <Icone nome="notificacoes" tamanho={18} cor={colors.text2} />
          {naoLidas > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeTexto}>{naoLidas > 9 ? "9+" : naoLidas}</Text>
            </View>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 60,
    paddingHorizontal: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: "rgba(9,9,11,0.75)",
  },
  topoCompacto: { paddingHorizontal: spacing.lg },
  sino: {
    width: ALVO_TOQUE,
    height: ALVO_TOQUE,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeTexto: { color: colors.text, fontFamily: fonts.bold, fontSize: 10 },
});
