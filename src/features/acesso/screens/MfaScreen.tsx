import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Aviso, Botao, Carregando } from "../../../shared/ui";
import * as auth from "../services/authService";
import { useApp } from "../store/AppStore";
import { colors, fonts, radius, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { codigoTotpValido } from "../../../shared/utils/validation";
import { CabecalhoAcesso, CartaoAcesso } from "../components/CartaoAcesso";

/**
 * Segundo fator no login. Só aparece para quem ativou a verificação em duas etapas
 * em Configurações (o banco exige a sessão aal2 dessas contas).
 */
export default function MfaScreen() {
  const { recarregar, sair } = useApp();
  const [fatorId, setFatorId] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(true);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let ativo = true;
    auth.fatorTotpVerificado().then(
      async (fator) => {
        if (!ativo) return;
        // Fator removido (ex.: reset pelo administrador): o servidor já não exige; relê o acesso.
        if (!fator) {
          await recarregar();
          return;
        }
        setFatorId(fator);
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
  }, [recarregar]);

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

  if (preparando) return <Carregando />;

  return (
    <CartaoAcesso>
      <CabecalhoAcesso titulo="Verificação em duas etapas" texto="Abra o aplicativo autenticador e digite o código do Tatunix Pro." />
      <View style={{ gap: spacing.sm }}>
        <TextInput
          value={codigo}
          onChangeText={(t) => {
            setCodigo(t.replace(/\D/g, "").slice(0, 6));
            if (erro) setErro(null);
          }}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          autoFocus
          placeholder="000000"
          placeholderTextColor={colors.text3}
          accessibilityLabel="Código de 6 dígitos"
          onSubmitEditing={() => void confirmar()}
          style={styles.codigo}
        />
        <Text style={styles.ajuda}>O código muda a cada 30 segundos.</Text>
      </View>

      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="CONFIRMAR" onPress={() => void confirmar()} carregando={enviando} desabilitado={!fatorId || codigo.length !== 6} />
      <Pressable accessibilityRole="button" onPress={() => void sair()} style={{ alignSelf: "center", paddingVertical: spacing.md, paddingHorizontal: spacing.sm }}>
        <Text style={styles.sair}>Sair e entrar com outra conta</Text>
      </Pressable>
      <Text style={styles.ajuda}>Perdeu o celular? Peça ao dono do estúdio (ou ao suporte, se você for o dono) para redefinir a verificação.</Text>
    </CartaoAcesso>
  );
}

const styles = StyleSheet.create({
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
