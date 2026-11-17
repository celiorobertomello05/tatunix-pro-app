import { useState } from "react";
import { Aviso, Botao, Campo, Cartao, Opcoes, Txt } from "../../../shared/ui";
import { PLANOS } from "../../acesso/domain/acesso";
import type { Periodicidade, Tier } from "../../../shared/domain/models";
import { env } from "../../../shared/config/env";
import * as contas from "../services/contasService";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { emailValido, problemaNaSenha } from "../../../shared/utils/validation";
import { OPCOES_PERIODO, OPCOES_TIER } from "./opcoesPlano";

export function NovoEstudio({ aoCancelar, aoCriar }: { aoCancelar: () => void; aoCriar: () => void }) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tier, setTier] = useState<Tier>("PRO");
  const [periodicidade, setPeriodicidade] = useState<Periodicidade>("MENSAL");
  const [limite, setLimite] = useState(String(PLANOS.PRO.limitePadrao));
  const [adminNome, setAdminNome] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminSenha, setAdminSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar() {
    const n = Number(limite);
    const problema =
      (!nome.trim() && "Informe o nome do estúdio.") ||
      (email.trim() && !emailValido(email) && "E-mail do estúdio inválido.") ||
      ((!Number.isInteger(n) || n < 0) && "Limite de tatuadores inválido.") ||
      (!adminNome.trim() && "Informe o nome do administrador.") ||
      (!emailValido(adminEmail) && "E-mail do administrador inválido.") ||
      problemaNaSenha(adminSenha);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await contas.criarEstudioComAdmin({
        nome,
        email,
        telefone,
        tier,
        periodicidade,
        limiteTatuadores: n,
        adminNome,
        adminEmail,
        adminSenha,
      });
      aoCriar();
    } catch (e) {
      setErro(mensagemAmigavel(e));
      setEnviando(false);
    }
  }

  return (
    <Cartao style={{ gap: spacing.md, borderColor: colors.primaryBorder }}>
      <Txt variante="subtitulo">Novo estúdio</Txt>
      <Campo rotulo="Nome do estúdio" value={nome} onChangeText={setNome} />
      <Campo rotulo="E-mail do estúdio (opcional)" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Campo rotulo="Telefone (opcional)" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" />
      <Opcoes
        rotulo="Plano"
        opcoes={OPCOES_TIER}
        valor={tier}
        aoMudar={(t) => {
          setTier(t);
          setLimite(String(PLANOS[t].limitePadrao));
        }}
      />
      <Opcoes rotulo="Cobrança" opcoes={OPCOES_PERIODO} valor={periodicidade} aoMudar={setPeriodicidade} />
      <Campo rotulo="Limite de tatuadores" value={limite} onChangeText={setLimite} keyboardType="number-pad" />
      <Txt variante="rotulo" cor={colors.text}>Administrador (dono do estúdio)</Txt>
      <Campo rotulo="Nome" value={adminNome} onChangeText={setAdminNome} />
      <Campo rotulo="E-mail de acesso" value={adminEmail} onChangeText={setAdminEmail} autoCapitalize="none" keyboardType="email-address" />
      <Campo
        rotulo="Senha inicial (mín. 10 caracteres)"
        value={adminSenha}
        onChangeText={setAdminSenha}
        secureTextEntry
        autoComplete="new-password"
      />
      {env.mfa ? <Txt variante="legenda">O administrador pode ativar a verificação em duas etapas (MFA) em Configurações.</Txt> : null}
      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="Criar estúdio" onPress={() => void salvar()} carregando={enviando} />
      <Botao titulo="Cancelar" variante="secundario" onPress={aoCancelar} />
    </Cartao>
  );
}
