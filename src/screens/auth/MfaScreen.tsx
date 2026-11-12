import { useEffect, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { CodigoQr } from "../../components/CodigoQr";
import { Aviso, Botao, BotaoPequeno, Carregando } from "../../components/ui";
import * as auth from "../../services/authService";
import type { CadastroTotp } from "../../services/authService";
import { useApp } from "../../store/AppStore";
import { colors, fonts, radius, spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { codigoTotpValido } from "../../utils/validation";
import { CabecalhoAcesso, CartaoAcesso, Passo, estilosAcesso } from "./CartaoAcesso";

/** Chave em blocos de 4 para facilitar a digitação no autenticador. */
function emBlocos(chave: string) {
  return chave.replace(/(.{4})/g, "$1 ").trim();
}

/**
 * Segundo fator obrigatório para todos os perfis.
 * Primeira vez: cadastra o autenticador (QR code, link ou chave). Depois: só pede o código.
 * Sem isto o banco não entrega nenhum dado (RLS exige sessão aal2).
 */
export default function MfaScreen() {
  const { acesso, recarregar, sair } = useApp();
  const [fatorId, setFatorId] = useState<string | null>(null);
  const [cadastro, setCadastro] = useState<CadastroTotp | null>(null);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [preparando, setPreparando] = useState(true);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let ativo = true;
    auth
      .fatorTotpVerificado()
      .then(async (existente) => {
        if (existente) return { fator: existente, novo: null };
        const novo = await auth.iniciarCadastroTotp();
        return { fator: novo.fatorId, novo };
      })
      .then(
        ({ fator, novo }) => {
          if (!ativo) return;
          setFatorId(fator);
          setCadastro(novo);
          setPreparando(false);
        },
        (e) => {
          if (!ativo) return;
          setErro(mensagemAmigavel(e));
          setPreparando(false);
        },
      );
    return () => {
      ativo = false;
    };
  }, []);

  async function confirmar() {
    if (!fatorId || !codigoTotpValido(codigo)) {
      setErro("Digite os 6 números do aplicativo autenticador.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await auth.verificarTotp(fatorId, codigo);
      await recarregar();
    } catch (e) {
      setErro(mensagemAmigavel(e));
      setCodigo("");
      setEnviando(false);
    }
  }

  async function copiarChave() {
    if (!cadastro) return;
    try {
      await navigator.clipboard.writeText(cadastro.segredo);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  if (preparando) return <Carregando />;
  const primeiraVez = Boolean(cadastro);
  const nome = acesso?.nome?.trim().split(/\s+/)[0];

  const campoCodigo = (
    <View style={{ gap: spacing.sm }}>
      <TextInput
        value={codigo}
        onChangeText={(t) => {
          const so = t.replace(/\D/g, "").slice(0, 6);
          setCodigo(so);
          if (erro) setErro(null);
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        autoFocus={!primeiraVez}
        placeholder="000000"
        placeholderTextColor={colors.text3}
        accessibilityLabel="Código de 6 dígitos"
        onSubmitEditing={() => void confirmar()}
        style={styles.codigo}
      />
      <Text style={styles.ajuda}>O código muda a cada 30 segundos.</Text>
    </View>
  );

  return (
    <CartaoAcesso largura={primeiraVez ? 460 : 380}>
      <CabecalhoAcesso
        titulo="Verificação em duas etapas"
        texto={
          primeiraVez
            ? `${nome ? `${nome}, p` : "P"}ara proteger os dados do estúdio, todas as contas precisam de um código do aplicativo autenticador (Google Authenticator, Microsoft Authenticator ou similar). Configure uma vez e use sempre que entrar.`
            : "Abra o aplicativo autenticador e digite o código do Tatunix Pro."
        }
      />

      {cadastro ? (
        <>
          <View style={estilosAcesso.divisor} />
          <Passo numero={1} titulo="Escaneie o QR code no aplicativo autenticador">
            <View style={styles.qr}>
              <CodigoQr valor={cadastro.uri} />
            </View>
            {Platform.OS !== "web" ? (
              <BotaoPequeno titulo="Abrir no autenticador deste celular" tom="primary" onPress={() => void Linking.openURL(cadastro.uri)} />
            ) : null}
            <View style={{ gap: spacing.xs }}>
              <Text style={styles.ajuda}>Não consegue escanear? Digite esta chave no aplicativo:</Text>
              <View style={styles.chave}>
                <Text selectable style={styles.chaveTexto}>
                  {emBlocos(cadastro.segredo)}
                </Text>
                {Platform.OS === "web" ? (
                  <Pressable accessibilityRole="button" onPress={() => void copiarChave()} style={styles.copiar}>
                    <Text style={styles.copiarTexto}>{copiado ? "Copiada" : "Copiar"}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </Passo>
          <View style={estilosAcesso.divisor} />
          <Passo numero={2} titulo="Digite o código de 6 dígitos que aparece no aplicativo">
            {campoCodigo}
          </Passo>
        </>
      ) : (
        campoCodigo
      )}

      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="CONFIRMAR" onPress={() => void confirmar()} carregando={enviando} desabilitado={!fatorId || codigo.length !== 6} />
      <Pressable accessibilityRole="button" onPress={() => void sair()} style={{ alignSelf: "center", padding: spacing.xs }}>
        <Text style={styles.sair}>Sair e entrar com outra conta</Text>
      </Pressable>
      {!primeiraVez ? (
        <Text style={styles.ajuda}>Perdeu o celular? Peça ao dono do estúdio (ou ao suporte, se você for o dono) para redefinir a verificação.</Text>
      ) : null}
    </CartaoAcesso>
  );
}

const styles = StyleSheet.create({
  qr: {
    alignSelf: "center",
    padding: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  chave: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySubtle,
  },
  chaveTexto: {
    flex: 1,
    color: colors.text,
    fontFamily: Platform.select({ web: "ui-monospace, Consolas, monospace", default: "monospace" }),
    fontSize: 13,
    letterSpacing: 1,
  },
  copiar: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.primary },
  copiarTexto: { color: colors.onPrimary, fontFamily: fonts.semibold, fontSize: 12 },
  codigo: {
    height: 56,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderMd,
    backgroundColor: "rgba(9,9,11,0.6)",
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 26,
    letterSpacing: 10,
    textAlign: "center",
  },
  ajuda: { color: colors.text3, fontFamily: fonts.regular, fontSize: 12, textAlign: "center" },
  sair: { color: colors.text2, fontFamily: fonts.regular, fontSize: 12.5 },
});
