import { useState } from "react";
import { View } from "react-native";
import { Aviso, BotaoConfirmar, BotaoPequeno, Campo } from "../../../shared/ui";
import { env } from "../../../shared/config/env";
import type { Tatuador } from "../services/cadastrosService";
import * as contas from "../services/contasService";
import { colors, spacing } from "../../../shared/theme";
import { emailValido, problemaNaSenha } from "../../../shared/utils/validation";

/** Criar o login do tatuador ou redefinir a senha dele. */
export function AcessoTatuador({
  tatuador,
  executar,
}: {
  tatuador: Tatuador;
  executar: (acao: () => Promise<unknown>, sucesso: string) => Promise<boolean>;
}) {
  const [aberto, setAberto] = useState(false);
  const [email, setEmail] = useState(tatuador.email ?? "");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const temAcesso = Boolean(tatuador.usuarioId);

  if (!aberto) {
    return (
      <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
        <BotaoPequeno titulo={temAcesso ? "Redefinir senha" : "Criar acesso ao sistema"} onPress={() => setAberto(true)} />
        {temAcesso && env.mfa ? (
          <BotaoConfirmar
            titulo="Resetar verificação em duas etapas"
            confirmacao="Use se o tatuador perdeu o celular. Ele volta a entrar só com a senha."
            onConfirm={() =>
              void executar(() => contas.resetarMfa(tatuador.usuarioId!), "Autenticador removido; o tatuador entra só com a senha e pode ativar de novo em Configurações.")
            }
          />
        ) : null}
      </View>
    );
  }

  async function enviar() {
    const problema = (!temAcesso && !emailValido(email) && "E-mail inválido.") || problemaNaSenha(senha);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    const ok = temAcesso
      ? await executar(() => contas.resetarSenha(tatuador.usuarioId!, senha), "Senha redefinida; sessões anteriores encerradas.")
      : await executar(() => contas.criarAcessoTatuador(tatuador.id, email, senha), "Acesso criado. Passe o e-mail e a senha ao tatuador.");
    if (ok) {
      setSenha("");
      setAberto(false);
    }
  }

  return (
    <View style={{ gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md }}>
      {!temAcesso ? (
        <Campo rotulo="E-mail de acesso" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      ) : null}
      <Campo
        rotulo={temAcesso ? "Nova senha (mín. 10 caracteres)" : "Senha inicial (mín. 10 caracteres)"}
        value={senha}
        onChangeText={setSenha}
        secureTextEntry
        autoComplete="new-password"
      />
      {erro ? <Aviso texto={erro} /> : null}
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <BotaoPequeno titulo={temAcesso ? "Redefinir" : "Criar acesso"} tom="primary" onPress={() => void enviar()} />
        <BotaoPequeno titulo="Cancelar" onPress={() => setAberto(false)} />
      </View>
    </View>
  );
}
