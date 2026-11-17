import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme";

/**
 * Marca do app: "TATUNIX" dourado com "PRO" (como na tela de login da versão web).
 * `em-linha` cabe na barra superior; `empilhada` fica no cartão das telas de acesso.
 */
export function Logo({ variante = "empilhada" }: { variante?: "empilhada" | "em-linha" }) {
  const emLinha = variante === "em-linha";
  return (
    <View accessibilityRole="header" accessibilityLabel="Tatunix Pro" style={emLinha ? styles.linha : styles.pilha}>
      <Text style={[styles.marca, emLinha ? styles.marcaLinha : null]}>TATUNIX</Text>
      <Text style={[styles.pro, emLinha ? styles.proLinha : null]}>P R O</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pilha: { alignItems: "center", gap: 6 },
  linha: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  marca: { color: colors.primary, fontFamily: fonts.bold, fontSize: 28, letterSpacing: 2 },
  marcaLinha: { fontSize: 18, letterSpacing: 1.5 },
  pro: { color: colors.text2, fontFamily: fonts.regular, fontSize: 12, letterSpacing: 4 },
  proLinha: { fontSize: 10, letterSpacing: 3 },
});
