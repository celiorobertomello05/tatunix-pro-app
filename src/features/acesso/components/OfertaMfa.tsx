import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { BotaoPequeno, Txt } from "../../../shared/ui";
import { Icone } from "../../../shared/ui/Icone";
import { ALVO_TOQUE, colors, radius, spacing } from "../../../shared/theme";
import { env } from "../../../shared/config/env";
import { fatorTotpVerificado } from "../services/authService";

/**
 * Aviso no topo da área logada oferecendo a verificação em duas etapas (opcional).
 * Some para quem já ativou; o X fecha até o próximo login (nada é guardado no aparelho).
 */
export function OfertaMfa({ aoAtivar }: { aoAtivar: () => void }) {
  const [mostrar, setMostrar] = useState(false);

  useEffect(() => {
    if (!env.mfa) return;
    fatorTotpVerificado().then(
      (fator) => setMostrar(!fator),
      () => undefined,
    );
  }, []);

  if (!mostrar) return null;
  return (
    <View accessibilityRole="alert" style={styles.caixa}>
      <View style={{ flex: 1, gap: spacing.xs }}>
        <Txt cor={colors.primary}>Proteja a sua conta</Txt>
        <Txt variante="legenda" cor={colors.text2}>
          Ative a verificação em duas etapas (opcional): além da senha, pedimos um código do seu aplicativo autenticador.
        </Txt>
        <View style={{ alignSelf: "flex-start" }}>
          <BotaoPequeno
            titulo="Ativar em Configurações"
            tom="primary"
            onPress={() => {
              setMostrar(false);
              aoAtivar();
            }}
          />
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" onPress={() => setMostrar(false)} style={styles.fechar}>
        <Icone nome="fechar" tamanho={18} cor={colors.text2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySubtle,
  },
  fechar: { width: ALVO_TOQUE, height: ALVO_TOQUE, alignItems: "center", justifyContent: "center", marginTop: -spacing.sm, marginRight: -spacing.sm },
});
