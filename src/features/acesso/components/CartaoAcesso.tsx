import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Tela } from "../../../shared/ui";
import { colors, fonts, radius, spacing } from "../../../shared/theme";

const FUNDO_LOGIN = require("../../../../assets/imagens/fundo-login.jpg");

/**
 * Moldura das telas de acesso (login, verificação em duas etapas, bloqueio):
 * papel de parede de tatuagem e cartão central com a marca "TATUNIX / P R O",
 * como na tela de login da versão web.
 */
export function CartaoAcesso({ children, largura = 380 }: { children: ReactNode; largura?: number }) {
  return (
    <Tela centralizar fundo={FUNDO_LOGIN}>
      <View style={[styles.cartao, { maxWidth: largura }]}>
        <View style={styles.marcaBloco}>
          <Text style={styles.marca}>TATUNIX</Text>
          <Text style={styles.pro}>P R O</Text>
        </View>
        {children}
      </View>
    </Tela>
  );
}

/** Título e texto de apoio dentro do cartão. */
export function CabecalhoAcesso({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <View style={{ gap: 6, alignItems: "center" }}>
      <Text style={styles.titulo}>{titulo}</Text>
      {texto ? <Text style={styles.texto}>{texto}</Text> : null}
    </View>
  );
}

/** Passo numerado (círculo dourado + título). */
export function Passo({ numero, titulo, children }: { numero: number; titulo: string; children?: ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <View style={styles.numero}>
          <Text style={styles.numeroTexto}>{numero}</Text>
        </View>
        <Text style={styles.passoTitulo}>{titulo}</Text>
      </View>
      {children}
    </View>
  );
}

export const estilosAcesso = StyleSheet.create({
  divisor: { height: 1, backgroundColor: colors.border },
});

const styles = StyleSheet.create({
  cartao: {
    width: "100%",
    alignSelf: "center",
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderMd,
    backgroundColor: "rgba(18,18,23,0.92)",
  },
  marcaBloco: { alignItems: "center", gap: 6, marginBottom: spacing.xs },
  marca: { color: colors.primary, fontFamily: fonts.bold, fontSize: 28, letterSpacing: 2 },
  pro: { color: colors.text2, fontFamily: fonts.regular, fontSize: 12, letterSpacing: 4 },
  titulo: { color: colors.text, fontFamily: fonts.bold, fontSize: 18, textAlign: "center" },
  texto: { color: colors.text2, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, textAlign: "center" },
  numero: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  numeroTexto: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 12 },
  passoTitulo: { color: colors.text, fontFamily: fonts.semibold, fontSize: 14, flexShrink: 1 },
});
