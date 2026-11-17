import { Pressable, StyleSheet, Text, View } from "react-native";
import type { MeuAcesso } from "../../shared/domain/models";
import { ALVO_TOQUE, colors, fonts, radius, spacing } from "../../shared/theme";
import { Avatar } from "../../features/arquivos/components/Avatar";
import { Icone } from "../../shared/ui/Icone";

/** Barra superior: selo do estúdio, caminho da página, sino de notificações, saudação e Sair. */
export function BarraSuperior({
  acesso,
  pagina,
  naoLidas,
  compacto,
  aoAbrirNotificacoes,
  aoSair,
}: {
  acesso: MeuAcesso;
  pagina: string;
  naoLidas: number | null;
  compacto: boolean;
  aoAbrirNotificacoes: () => void;
  aoSair: () => void;
}) {
  const base = acesso.estudioNome ?? "Tatunix Pro";
  return (
    <View style={[styles.topo, compacto ? styles.topoCompacto : null]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flexShrink: 1 }}>
        <View style={styles.selo} accessibilityLabel={base}>
          <Text style={styles.seloTexto}>{base.charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.caminho} numberOfLines={1}>
          {compacto ? null : <Text style={{ color: colors.text3 }}>{base}  /  </Text>}
          <Text style={{ color: colors.text, fontFamily: fonts.semibold }}>{pagina}</Text>
        </Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        {naoLidas !== null ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Notificações: ${naoLidas} não lidas`} onPress={aoAbrirNotificacoes} style={[styles.botaoIcone, compacto ? styles.toque : null]}>
            <Icone nome="notificacoes" tamanho={17} cor={colors.text2} />
            {naoLidas > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeTexto}>{naoLidas > 9 ? "9+" : naoLidas}</Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
        {!compacto ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <Avatar nome={acesso.nome} fotoPath={acesso.fotoPath} tamanho={28} />
            <Text style={{ color: colors.text2, fontFamily: fonts.regular, fontSize: 13 }}>Olá, {acesso.nome}</Text>
          </View>
        ) : null}
        <Pressable accessibilityRole="button" onPress={aoSair} style={[styles.sair, compacto ? styles.sairCompacto : null]}>
          <Text style={{ color: colors.text, fontFamily: fonts.medium, fontSize: 13 }}>Sair</Text>
        </Pressable>
      </View>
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
  selo: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  seloTexto: { color: colors.primary, fontFamily: fonts.bold, fontSize: 14 },
  toque: { width: ALVO_TOQUE, height: ALVO_TOQUE },
  sairCompacto: { minHeight: ALVO_TOQUE, justifyContent: "center", paddingHorizontal: spacing.lg },
  caminho: { fontFamily: fonts.regular, fontSize: 13, flexShrink: 1 },
  botaoIcone: {
    width: 36,
    height: 36,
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
  sair: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderMd,
  },
});
