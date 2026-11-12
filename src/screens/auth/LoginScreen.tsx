import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Captcha, captchaAtivo } from "../../components/Captcha";
import { Aviso, Botao, Campo, Tela, Txt } from "../../components/ui";
import { authDisponivel } from "../../services/authService";
import { useApp } from "../../store/AppStore";
import { colors, fonts, radius, spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { emailValido } from "../../utils/validation";
import PrivacidadeScreen from "./PrivacidadeScreen";

const FUNDO_LOGIN = require("../../../assets/imagens/fundo-login.jpg");

/** Login com o mesmo visual da versão web: papel de parede de tatuagem e cartão central. */
export default function LoginScreen() {
  const { entrar } = useApp();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  // O token do CAPTCHA vale uma vez: após cada tentativa o widget é recriado.
  const [tentativa, setTentativa] = useState(0);
  const [privacidade, setPrivacidade] = useState(false);
  const aoMudarToken = useCallback((t: string | null) => setCaptcha(t), []);

  async function enviar() {
    if (!emailValido(email) || !senha) {
      setErro("Informe e-mail e senha.");
      return;
    }
    if (captchaAtivo() && !captcha) {
      setErro("Confirme que você não é um robô.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await entrar(email, senha, captcha);
    } catch (e) {
      // Mesma mensagem para conta inexistente ou senha errada (sem enumeração de contas).
      setErro(mensagemAmigavel(e));
    } finally {
      setEnviando(false);
      setSenha("");
      setCaptcha(null);
      setTentativa((n) => n + 1);
    }
  }

  if (privacidade) return <PrivacidadeScreen aoVoltar={() => setPrivacidade(false)} />;

  return (
    <Tela centralizar fundo={FUNDO_LOGIN}>
      <View style={styles.cartao}>
        <View style={{ alignItems: "center", gap: 6, marginBottom: spacing.sm }}>
          <Text style={styles.marca}>TATUNIX</Text>
          <Text style={styles.pro}>P R O</Text>
        </View>
        {!authDisponivel() ? (
          <Aviso tom="warning" texto="Servidor não configurado. Copie .env.example para .env e preencha a URL e a chave anon do Supabase." />
        ) : null}
        <Campo
          rotulo="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          placeholder="seuemail@exemplo.com"
        />
        <Campo
          rotulo="Senha"
          value={senha}
          onChangeText={setSenha}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          placeholder="••••••••"
          onSubmitEditing={() => void enviar()}
        />
        <Captcha key={tentativa} aoMudarToken={aoMudarToken} />
        {erro ? <Aviso texto={erro} /> : null}
        <Botao titulo="ENTRAR" onPress={() => void enviar()} carregando={enviando} />
        <Pressable accessibilityRole="link" onPress={() => setPrivacidade(true)} style={{ alignSelf: "center", padding: spacing.xs }}>
          <Txt variante="legenda" cor={colors.text2}>
            Política de Privacidade
          </Txt>
        </Pressable>
      </View>
    </Tela>
  );
}

const styles = StyleSheet.create({
  cartao: {
    width: "100%",
    maxWidth: 380,
    alignSelf: "center",
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderMd,
    backgroundColor: "rgba(18,18,23,0.9)",
  },
  marca: { color: colors.primary, fontFamily: fonts.bold, fontSize: 28, letterSpacing: 2 },
  pro: { color: colors.text2, fontFamily: fonts.regular, fontSize: 12, letterSpacing: 4 },
});
