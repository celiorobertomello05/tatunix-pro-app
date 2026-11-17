import { useEffect, useState } from "react";
import { Linking, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { CodigoQr } from "./CodigoQr";
import { Aviso, Botao, BotaoConfirmar, BotaoPequeno, Cartao, Selo, Txt } from "../../../shared/ui";
import * as auth from "../services/authService";
import type { CadastroTotp } from "../services/authService";
import { useApp } from "../store/AppStore";
import { colors, fonts, radius, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { codigoTotpValido } from "../../../shared/utils/validation";

/** Chave em blocos de 4 para facilitar a digitação no autenticador. */
function emBlocos(chave: string) {
  return chave.replace(/(.{4})/g, "$1 ").trim();
}

/**
 * Verificação em duas etapas opcional: cada pessoa liga ou desliga para a própria conta.
 * Ligada, o login pede o código do aplicativo autenticador (o banco exige sessão aal2).
 */
export function MinhaVerificacao() {
  const { recarregar } = useApp();
  const [ativa, setAtiva] = useState<boolean | null>(null);
  const [cadastro, setCadastro] = useState<CadastroTotp | null>(null);
  const [codigo, setCodigo] = useState("");
  const [msg, setMsg] = useState<{ texto: string; ok: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    auth.fatorTotpVerificado().then(
      (id) => setAtiva(Boolean(id)),
      (e) => setMsg({ texto: mensagemAmigavel(e), ok: false }),
    );
  }, []);

  async function comecar() {
    setMsg(null);
    setEnviando(true);
    try {
      setCadastro(await auth.iniciarCadastroTotp());
      setCodigo("");
    } catch (e) {
      setMsg({ texto: mensagemAmigavel(e), ok: false });
    } finally {
      setEnviando(false);
    }
  }

  async function confirmar() {
    if (!cadastro || !codigoTotpValido(codigo)) {
      setMsg({ texto: "Digite os 6 números do aplicativo autenticador.", ok: false });
      return;
    }
    setEnviando(true);
    try {
      await auth.verificarTotp(cadastro.fatorId, codigo);
      setCadastro(null);
      setAtiva(true);
      setMsg({ texto: "Verificação em duas etapas ativada. O código será pedido nos próximos logins.", ok: true });
      await recarregar();
    } catch (e) {
      setMsg({ texto: mensagemAmigavel(e), ok: false });
      setCodigo("");
    } finally {
      setEnviando(false);
    }
  }

  async function desativar() {
    setMsg(null);
    setEnviando(true);
    try {
      await auth.desativarTotp();
      setAtiva(false);
      setMsg({ texto: "Verificação em duas etapas desativada.", ok: true });
      await recarregar();
    } catch (e) {
      setMsg({ texto: mensagemAmigavel(e), ok: false });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Cartao style={{ gap: spacing.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        <Txt variante="rotulo">Verificação em duas etapas</Txt>
        {ativa === null ? null : <Selo texto={ativa ? "Ativada" : "Desativada"} tom={ativa ? "success" : "neutral"} />}
      </View>
      <Txt variante="legenda">
        Opcional e recomendada. Ativada, além da senha o login pede um código do aplicativo autenticador (Google
        Authenticator, Microsoft Authenticator ou similar).
      </Txt>

      {ativa === false && !cadastro ? (
        <Botao titulo="Ativar verificação em duas etapas" variante="secundario" onPress={() => void comecar()} carregando={enviando} />
      ) : null}

      {cadastro ? (
        <View style={{ gap: spacing.md }}>
          <Txt variante="legenda">1. Escaneie o QR code no aplicativo autenticador.</Txt>
          <View style={styles.qr}>
            <CodigoQr valor={cadastro.uri} />
          </View>
          {Platform.OS !== "web" ? (
            <BotaoPequeno titulo="Abrir no autenticador deste celular" tom="primary" onPress={() => void Linking.openURL(cadastro.uri)} />
          ) : null}
          <Txt variante="legenda">Não consegue escanear? Digite esta chave no aplicativo:</Txt>
          <Text selectable style={styles.chave}>
            {emBlocos(cadastro.segredo)}
          </Text>
          <Txt variante="legenda">2. Digite o código de 6 dígitos que aparece no aplicativo.</Txt>
          <TextInput
            value={codigo}
            onChangeText={(t) => setCodigo(t.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            placeholder="000000"
            placeholderTextColor={colors.text3}
            accessibilityLabel="Código de 6 dígitos"
            onSubmitEditing={() => void confirmar()}
            style={styles.codigo}
          />
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            <View style={{ flex: 1, minWidth: 160 }}>
              <Botao titulo="Confirmar e ativar" onPress={() => void confirmar()} carregando={enviando} desabilitado={codigo.length !== 6} />
            </View>
            <BotaoPequeno titulo="Cancelar" onPress={() => setCadastro(null)} />
          </View>
        </View>
      ) : null}

      {ativa ? (
        <BotaoConfirmar
          titulo="Desativar"
          confirmacao="O login voltará a pedir só a senha."
          onConfirm={() => void desativar()}
          carregando={enviando}
        />
      ) : null}

      {msg ? <Aviso texto={msg.texto} tom={msg.ok ? "success" : "danger"} /> : null}
    </Cartao>
  );
}

const styles = StyleSheet.create({
  qr: { alignSelf: "center", padding: spacing.xs, borderRadius: radius.sm, backgroundColor: "#FFFFFF", overflow: "hidden" },
  chave: {
    color: colors.text,
    fontFamily: Platform.select({ web: "ui-monospace, Consolas, monospace", default: "monospace" }),
    fontSize: 13,
    letterSpacing: 1,
    padding: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySubtle,
  },
  codigo: {
    height: 52,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderMd,
    backgroundColor: "rgba(9,9,11,0.6)",
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 24,
    letterSpacing: 10,
    textAlign: "center",
  },
});
