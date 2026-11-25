import { useState } from "react";
import type { ReactNode } from "react";
import { ActivityIndicator, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { ImageSourcePropType, TextInputProps, TextStyle, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icone } from "./Icone";
import type { NomeIcone } from "./Icone";
import { useLarguraTela } from "../hooks/useLarguraTela";
import { ALVO_TOQUE, CONTENT_MAX_WIDTH, colors, fonts, radius, spacing, tons } from "../theme";
import type { Tom } from "../theme";

/** Componentes visuais básicos. Cores e medidas vêm sempre de src/theme. */

/** Papel de parede com a camada escura da versão web (rgba(9,9,11,0.82) por cima). */
export function Fundo({ imagem, children }: { imagem: ImageSourcePropType; children: ReactNode }) {
  return (
    <ImageBackground source={imagem} resizeMode="cover" style={[styles.tela, styles.fundo]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
      {children}
    </ImageBackground>
  );
}

export function Tela({
  children,
  centralizar = false,
  fundo,
}: {
  children: ReactNode;
  centralizar?: boolean;
  fundo?: ImageSourcePropType;
}) {
  const corpo = (
    <SafeAreaView style={[styles.tela, fundo ? { backgroundColor: "transparent" } : null]}>
      <ScrollView
        contentContainerStyle={[styles.rolagem, centralizar && styles.centralizar]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.conteudo}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
  return fundo ? <Fundo imagem={fundo}>{corpo}</Fundo> : corpo;
}

/** "pagina" = título de cada tela (24px, como na versão web). */
type Variante = "titulo" | "pagina" | "subtitulo" | "corpo" | "rotulo" | "legenda" | "numero";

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

/** Campo de texto. Se for senha (secureTextEntry), ganha o botão Mostrar/Ocultar. */
export function Campo({ rotulo, secureTextEntry, ...props }: TextInputProps & { rotulo: string }) {
  const [visivel, setVisivel] = useState(false);
  return (
    <View style={{ gap: spacing.xs }}>
      <Txt variante="rotulo">{rotulo}</Txt>
      <View style={styles.campoLinha}>
        <TextInput
          placeholderTextColor={colors.text3}
          style={[styles.campo, styles.campoFlex, secureTextEntry ? styles.campoComBotao : null]}
          accessibilityLabel={rotulo}
          secureTextEntry={secureTextEntry && !visivel}
          {...props}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setVisivel((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visivel ? "Ocultar senha" : "Mostrar senha"}
            style={styles.campoBotao}
          >
            <Text style={styles.campoBotaoTexto}>{visivel ? "Ocultar" : "Mostrar"}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** No celular o cartão tem menos respiro interno, sobrando largura para o conteúdo. */
export function Cartao({ children, style }: { children: ReactNode; style?: ViewStyle | (ViewStyle | null)[] }) {
  const { compacto } = useLarguraTela();
  return <View style={[styles.cartao, compacto ? styles.cartaoCompacto : null, style]}>{children}</View>;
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
    <View style={[styles.selo, { backgroundColor: tons[tom].bg, borderWidth: 1, borderColor: tons[tom].border }]}>
      <Text style={[styles.seloTexto, { color: tons[tom].fg }]}>{texto}</Text>
    </View>
  );
}

/**
 * Cartão de indicador (KPI) como no painel da versão web: rótulo em caixa alta,
 * ícone num quadrado à direita, valor grande; o "destaque" fica dourado.
 */
export function Indicador({
  titulo,
  valor,
  detalhe,
  icone,
  destaque = false,
}: {
  titulo: string;
  valor: string;
  detalhe?: string;
  icone?: NomeIcone;
  destaque?: boolean;
}) {
  return (
    <Cartao style={[styles.indicador, destaque ? styles.indicadorDestaque : null]}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm }}>
        <Text style={styles.indicadorTitulo}>{titulo.toUpperCase()}</Text>
        {icone ? (
          <View style={styles.indicadorIcone}>
            <Icone nome={icone} tamanho={16} cor={colors.primary} />
          </View>
        ) : null}
      </View>
      <Text style={[styles.numero, destaque ? { color: colors.primary } : null]}>{valor}</Text>
      {detalhe ? <Txt variante="legenda">{detalhe}</Txt> : null}
    </Cartao>
  );
}

/** Título da página com subtítulo (como "Painel de Estúdio" na versão web). */
export function TituloPagina({ titulo, subtitulo, acao }: { titulo: string; subtitulo?: string; acao?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: spacing.md, flexWrap: "wrap" }}>
      <View style={{ gap: 2, flexShrink: 1 }}>
        <Text style={styles.tituloPagina}>{titulo}</Text>
        {subtitulo ? <Txt variante="legenda">{subtitulo}</Txt> : null}
      </View>
      {acao ? <View style={{ minWidth: 160 }}>{acao}</View> : null}
    </View>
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
  const { compacto } = useLarguraTela();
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
              style={[styles.opcao, compacto && styles.toqueCompacto, ativo && styles.opcaoAtiva]}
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

/** Botão secundário compacto; no celular ganha altura mínima de toque (44px). */
export function BotaoPequeno({ titulo, onPress, tom = "neutral" }: { titulo: string; onPress: () => void; tom?: Tom }) {
  const { compacto } = useLarguraTela();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.botaoPequeno,
        compacto && styles.toqueCompacto,
        { backgroundColor: tons[tom].bg },
        pressed && { opacity: 0.7 },
      ]}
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
  /** A imagem de fundo tem o tamanho natural (1536px+); sem isto a página rola de lado na web. */
  fundo: { overflow: "hidden" },
  rolagem: { flexGrow: 1, padding: spacing.lg },
  centralizar: { justifyContent: "center", alignItems: "center" },
  conteudo: { width: "100%", maxWidth: CONTENT_MAX_WIDTH, alignSelf: "center", gap: spacing.lg },
  titulo: { color: colors.text, fontSize: 26, fontFamily: fonts.extrabold },
  tituloPagina: { color: colors.text, fontSize: 24, fontFamily: fonts.bold, letterSpacing: -0.3 },
  pagina: { color: colors.text, fontSize: 24, fontFamily: fonts.bold, letterSpacing: -0.3 },
  subtitulo: { color: colors.text, fontSize: 16, fontFamily: fonts.bold },
  corpo: { color: colors.text2, fontSize: 14, lineHeight: 21, fontFamily: fonts.regular },
  rotulo: { color: colors.text2, fontSize: 13, fontFamily: fonts.medium },
  legenda: { color: colors.text3, fontSize: 12, fontFamily: fonts.regular },
  numero: { color: colors.text, fontSize: 26, fontFamily: fonts.extrabold, letterSpacing: -0.5 },
  botao: {
    minHeight: 46,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  botaoPrimario: { backgroundColor: colors.primary },
  botaoSecundario: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.borderMd },
  botaoTexto: { fontSize: 14, fontFamily: fonts.semibold, letterSpacing: 0.6 },
  campoLinha: { flexDirection: "row", alignItems: "center" },
  campoFlex: { flex: 1 },
  campoComBotao: { paddingRight: 84 },
  campoBotao: { position: "absolute", right: 0, minHeight: ALVO_TOQUE, minWidth: ALVO_TOQUE, paddingHorizontal: spacing.md, justifyContent: "center" },
  campoBotaoTexto: { color: colors.primary, fontSize: 13, fontFamily: fonts.regular },
  campo: {
    minHeight: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderMd,
    backgroundColor: "rgba(9,9,11,0.6)",
    color: colors.text,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    fontFamily: fonts.regular,
  },
  cartao: {
    backgroundColor: colors.cartao,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  cartaoCompacto: { padding: spacing.lg, borderRadius: radius.md },
  aviso: { borderRadius: radius.sm, padding: spacing.md },
  selo: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  seloTexto: { fontSize: 11, fontFamily: fonts.semibold, letterSpacing: 0.4 },
  indicador: { flexGrow: 1, flexBasis: 200, gap: spacing.md },
  indicadorDestaque: { borderColor: colors.primaryBorder, backgroundColor: "rgba(30,25,15,0.92)" },
  indicadorTitulo: { color: colors.text3, fontSize: 11, fontFamily: fonts.semibold, letterSpacing: 1.2, flexShrink: 1 },
  indicadorIcone: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  opcao: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderMd,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  opcaoAtiva: { borderColor: colors.primaryBorder, backgroundColor: colors.primarySubtle },
  opcaoTexto: { color: colors.text2, fontSize: 13, fontFamily: fonts.medium },
  botaoPequeno: { borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 6, justifyContent: "center" },
  toqueCompacto: { minHeight: ALVO_TOQUE, paddingHorizontal: spacing.lg, justifyContent: "center" },
});
