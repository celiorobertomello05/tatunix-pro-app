import { useState } from "react";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { TextInputProps, TextStyle, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CONTENT_MAX_WIDTH, colors, radius, spacing, tons } from "../../theme";
import type { Tom } from "../../theme";

/** Componentes visuais básicos. Cores e medidas vêm sempre de src/theme. */

export function Tela({ children, centralizar = false }: { children: ReactNode; centralizar?: boolean }) {
  return (
    <SafeAreaView style={styles.tela}>
      <ScrollView
        contentContainerStyle={[styles.rolagem, centralizar && styles.centralizar]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.conteudo}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

type Variante = "titulo" | "subtitulo" | "corpo" | "rotulo" | "legenda" | "numero";

export function Txt({
  children,
  variante = "corpo",
  cor,
  style,
}: {
  children: ReactNode;
  variante?: Variante;
  cor?: string;
  style?: TextStyle;
}) {
  return <Text style={[styles[variante], cor ? { color: cor } : null, style]}>{children}</Text>;
}

export function Botao({
  titulo,
  onPress,
  carregando = false,
  desabilitado = false,
  variante = "primario",
}: {
  titulo: string;
  onPress: () => void;
  carregando?: boolean;
  desabilitado?: boolean;
  variante?: "primario" | "secundario";
}) {
  const inativo = carregando || desabilitado;
  const primario = variante === "primario";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inativo, busy: carregando }}
      disabled={inativo}
      onPress={onPress}
      style={({ pressed }) => [
        styles.botao,
        primario ? styles.botaoPrimario : styles.botaoSecundario,
        pressed && primario && { backgroundColor: colors.primaryPressed },
        inativo && { opacity: 0.6 },
      ]}
    >
      {carregando ? (
        <ActivityIndicator color={primario ? colors.onPrimary : colors.primary} />
      ) : (
        <Text style={[styles.botaoTexto, { color: primario ? colors.onPrimary : colors.text }]}>{titulo}</Text>
      )}
    </Pressable>
  );
}

export function Campo({ rotulo, ...props }: TextInputProps & { rotulo: string }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Txt variante="rotulo">{rotulo}</Txt>
      <TextInput placeholderTextColor={colors.text3} style={styles.campo} accessibilityLabel={rotulo} {...props} />
    </View>
  );
}

export function Cartao({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.cartao, style]}>{children}</View>;
}

export function Aviso({ texto, tom = "danger" }: { texto: string; tom?: Tom }) {
  return (
    <View accessibilityRole="alert" style={[styles.aviso, { backgroundColor: tons[tom].bg }]}>
      <Txt cor={tons[tom].fg}>{texto}</Txt>
    </View>
  );
}

export function Selo({ texto, tom = "neutral" }: { texto: string; tom?: Tom }) {
  return (
    <View style={[styles.selo, { backgroundColor: tons[tom].bg }]}>
      <Text style={[styles.seloTexto, { color: tons[tom].fg }]}>{texto}</Text>
    </View>
  );
}

/** Cartão de indicador: título pequeno e número grande. */
export function Indicador({ titulo, valor, detalhe }: { titulo: string; valor: string; detalhe?: string }) {
  return (
    <Cartao style={styles.indicador}>
      <Txt variante="legenda">{titulo}</Txt>
      <Txt variante="numero">{valor}</Txt>
      {detalhe ? <Txt variante="legenda">{detalhe}</Txt> : null}
    </Cartao>
  );
}

/** Escolha única entre poucas opções (plano, periodicidade, cor). */
export function Opcoes<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  opcoes: { valor: T; texto: string; cor?: string }[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Txt variante="rotulo">{rotulo}</Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }} accessibilityRole="radiogroup">
        {opcoes.map((o) => {
          const ativo = o.valor === valor;
          return (
            <Pressable
              key={o.valor}
              accessibilityRole="radio"
              accessibilityState={{ selected: ativo }}
              onPress={() => aoMudar(o.valor)}
              style={[styles.opcao, ativo && styles.opcaoAtiva]}
            >
              <Text style={[styles.opcaoTexto, ativo && { color: colors.primary }, o.cor ? { color: o.cor, fontSize: 18 } : null]}>
                {o.texto}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Botão que pede um segundo toque para ações sensíveis (funciona igual na web e no Android). */
export function BotaoConfirmar({
  titulo,
  confirmacao,
  onConfirm,
  carregando = false,
}: {
  titulo: string;
  confirmacao: string;
  onConfirm: () => void;
  carregando?: boolean;
}) {
  const [armado, setArmado] = useState(false);
  if (!armado) return <BotaoPequeno titulo={titulo} onPress={() => setArmado(true)} />;
  return (
    <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center", flexWrap: "wrap" }}>
      <Txt variante="legenda" cor={colors.warning}>{confirmacao}</Txt>
      <BotaoPequeno
        titulo={carregando ? "Aguarde…" : "Confirmar"}
        tom="danger"
        onPress={() => {
          setArmado(false);
          onConfirm();
        }}
      />
      <BotaoPequeno titulo="Cancelar" onPress={() => setArmado(false)} />
    </View>
  );
}

export function BotaoPequeno({ titulo, onPress, tom = "neutral" }: { titulo: string; onPress: () => void; tom?: Tom }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.botaoPequeno, { backgroundColor: tons[tom].bg }, pressed && { opacity: 0.7 }]}
    >
      <Text style={[styles.seloTexto, { color: tom === "neutral" ? colors.text : tons[tom].fg }]}>{titulo}</Text>
    </Pressable>
  );
}

export function Carregando() {
  return (
    <View style={[styles.tela, styles.centralizar, { flex: 1 }]}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.bg },
  rolagem: { flexGrow: 1, padding: spacing.lg },
  centralizar: { justifyContent: "center", alignItems: "center" },
  conteudo: { width: "100%", maxWidth: CONTENT_MAX_WIDTH, alignSelf: "center", gap: spacing.lg },
  titulo: { color: colors.text, fontSize: 26, fontWeight: "800" },
  subtitulo: { color: colors.text, fontSize: 18, fontWeight: "700" },
  corpo: { color: colors.text2, fontSize: 15, lineHeight: 22 },
  rotulo: { color: colors.text2, fontSize: 13, fontWeight: "600" },
  legenda: { color: colors.text3, fontSize: 12 },
  numero: { color: colors.text, fontSize: 22, fontWeight: "800" },
  botao: {
    minHeight: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  botaoPrimario: { backgroundColor: colors.primary },
  botaoSecundario: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.borderMd },
  botaoTexto: { fontSize: 15, fontWeight: "700" },
  campo: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderMd,
    backgroundColor: colors.surface2,
    color: colors.text,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  cartao: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  aviso: { borderRadius: radius.md, padding: spacing.md },
  selo: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  seloTexto: { fontSize: 12, fontWeight: "700" },
  indicador: { flexGrow: 1, flexBasis: 200, gap: spacing.xs },
  opcao: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderMd,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  opcaoAtiva: { borderColor: colors.primaryBorder, backgroundColor: colors.primarySubtle },
  opcaoTexto: { color: colors.text2, fontSize: 13, fontWeight: "600" },
  botaoPequeno: { borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 6 },
});
