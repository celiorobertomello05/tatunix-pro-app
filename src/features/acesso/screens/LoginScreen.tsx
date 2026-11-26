import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { Captcha, captchaAtivo } from "../components/Captcha";
import { Aviso, Botao, Campo, Txt } from "../../../shared/ui";
import { authDisponivel } from "../services/authService";
import { useApp } from "../store/AppStore";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { emailValido } from "../../../shared/utils/validation";
import { env } from "../../../shared/config/env";
import { CartaoAcesso } from "../components/CartaoAcesso";
import PrivacidadeScreen from "./PrivacidadeScreen";
import AssinaturaFluxo from "../../assinaturas/screens/AssinaturaFluxo";
import { SUPORTE } from "../../assinaturas/domain/assinatura";

/** Login com o mesmo visual da versão web: papel de parede de tatuagem e cartão central. */
export default function LoginScreen() {
  const { entrar, entrarComGoogle } = useApp();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  // O token do CAPTCHA vale uma vez: após cada tentativa o widget é recriado.
  const [tentativa, setTentativa] = useState(0);
  const [privacidade, setPrivacidade] = useState(false);
  const [assinar, setAssinar] = useState(false);
  const [suporte, setSuporte] = useState(false);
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

  async function google() {
    setErro(null);
    setEnviando(true);
    try {
      await entrarComGoogle();
    } catch (e) {
      setErro(mensagemAmigavel(e));
    } finally {
      setEnviando(false);
    }
  }

  if (assinar) return <AssinaturaFluxo aoSair={() => setAssinar(false)} />;
  if (privacidade) return <PrivacidadeScreen aoVoltar={() => setPrivacidade(false)} />;

  return (
    <CartaoAcesso>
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
        {env.googleLogin ? (
          <Botao titulo="Entrar com Google" variante="secundario" onPress={() => void google()} desabilitado={enviando} />
        ) : null}
        <Botao titulo="Conheça os planos · Cadastre-se" variante="secundario" onPress={() => setAssinar(true)} desabilitado={enviando} />
        <Pressable accessibilityRole="button" onPress={() => setSuporte((v) => !v)} style={{ alignSelf: "center", paddingVertical: spacing.sm, paddingHorizontal: spacing.sm }}>
          <Txt variante="legenda" cor={colors.primary}>
            Suporte para você
          </Txt>
        </Pressable>
        {suporte ? (
          <View style={{ gap: 4, alignItems: "center" }}>
            <Txt variante="legenda" cor={colors.text2}>E-mail: {SUPORTE.email}</Txt>
            <Txt variante="legenda" cor={colors.text2}>WhatsApp: {SUPORTE.whatsapp}</Txt>
            <Txt variante="legenda" cor={colors.text3}>{SUPORTE.horario}</Txt>
          </View>
        ) : null}
        <Pressable accessibilityRole="link" onPress={() => setPrivacidade(true)} style={{ alignSelf: "center", paddingVertical: spacing.md, paddingHorizontal: spacing.sm }}>
          <Txt variante="legenda" cor={colors.text2}>
            Política de Privacidade
          </Txt>
        </Pressable>
    </CartaoAcesso>
  );
}
