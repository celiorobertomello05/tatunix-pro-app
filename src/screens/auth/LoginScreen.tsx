import { useState } from "react";
import { View } from "react-native";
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

  async function enviar() {
    if (!emailValido(email) || !senha) {
      setErro("Informe e-mail e senha.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await entrar(email, senha);
    } catch (e) {
      // Mesma mensagem para conta inexistente ou senha errada (sem enumeração de contas).
      setErro(mensagemAmigavel(e));
    } finally {
      setEnviando(false);
      setSenha("");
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
