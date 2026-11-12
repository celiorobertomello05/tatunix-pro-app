import { useCallback, useState } from "react";
import { View } from "react-native";
import { Captcha, captchaAtivo } from "../../components/Captcha";
import { Aviso, Botao, Campo, Cartao, Tela, Txt } from "../../components/ui";
import { authDisponivel } from "../../services/authService";
import { useApp } from "../../store/AppStore";
import { colors, spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { emailValido } from "../../utils/validation";

export default function LoginScreen() {
  const { entrar } = useApp();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  // O token do CAPTCHA vale uma vez: após cada tentativa o widget é recriado.
  const [tentativa, setTentativa] = useState(0);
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

  return (
    <Tela centralizar>
      <View style={{ width: "100%", maxWidth: 420, alignSelf: "center", gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}>
          <Txt variante="titulo">
            Tatunix <Txt variante="titulo" cor={colors.primary}>Pro</Txt>
          </Txt>
          <Txt>Gestão para estúdios de tatuagem</Txt>
        </View>
        <Cartao style={{ gap: spacing.md }}>
          {!authDisponivel() ? (
            <Aviso tom="warning" texto="Servidor não configurado. Copie .env.example para .env e preencha a URL e a chave anon do Supabase." />
          ) : null}
          <Campo
            rotulo="E-mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="username"
            placeholder="voce@estudio.com"
          />
          <Campo
            rotulo="Senha"
            value={senha}
            onChangeText={setSenha}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            onSubmitEditing={() => void enviar()}
          />
          <Captcha key={tentativa} aoMudarToken={aoMudarToken} />
          {erro ? <Aviso texto={erro} /> : null}
          <Botao titulo="Entrar" onPress={() => void enviar()} carregando={enviando} />
        </Cartao>
        <Txt variante="legenda" style={{ textAlign: "center" }}>
          Contas são criadas pelo estúdio ou pelo suporte da plataforma.
        </Txt>
      </View>
    </Tela>
  );
}
