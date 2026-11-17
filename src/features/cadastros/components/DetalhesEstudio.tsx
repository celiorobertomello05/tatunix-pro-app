import { useState } from "react";
import { View } from "react-native";
import { Aviso, BotaoConfirmar, BotaoPequeno, Campo, Opcoes } from "../../../shared/ui";
import { PLANOS } from "../../acesso/domain/acesso";
import type { EstudioResumo, Tier } from "../../../shared/domain/models";
import { env } from "../../../shared/config/env";
import * as cadastros from "../services/cadastrosService";
import * as contas from "../services/contasService";
import { OPCOES_TIER } from "./opcoesPlano";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { problemaNaSenha } from "../../../shared/utils/validation";

/** Mudar plano/limite e resetar a senha do admin (abre sob demanda). */
export function DetalhesEstudio({
  estudio,
  executar,
}: {
  estudio: EstudioResumo;
  executar: (acao: () => Promise<unknown>, sucesso: string) => Promise<boolean>;
}) {
  const [aberto, setAberto] = useState(false);
  const [tier, setTier] = useState<Tier>(estudio.tier);
  const [limite, setLimite] = useState(String(estudio.limiteTatuadores));
  const [admins, setAdmins] = useState<cadastros.AdminDoEstudio[] | null>(null);
  const [adminId, setAdminId] = useState<string | null>(null);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  function abrir() {
    setAberto(true);
    cadastros.adminsDoEstudio(estudio.id).then(
      (lista) => {
        setAdmins(lista);
        setAdminId(lista[0]?.id ?? null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }

  if (!aberto) return <BotaoPequeno titulo="Plano e acesso do admin" onPress={abrir} />;

  return (
    <View style={{ gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md }}>
      <Opcoes
        rotulo="Plano"
        opcoes={OPCOES_TIER}
        valor={tier}
        aoMudar={(t) => {
          setTier(t);
          setLimite(String(PLANOS[t].limitePadrao));
        }}
      />
      <Campo rotulo="Limite de tatuadores (extras: +R$ 30/mês cada)" value={limite} onChangeText={setLimite} keyboardType="number-pad" />
      <BotaoPequeno
        titulo="Salvar plano"
        tom="primary"
        onPress={() => {
          const n = Number(limite);
          if (!Number.isInteger(n) || n < 0) {
            setErro("Limite inválido.");
            return;
          }
          setErro(null);
          void executar(() => cadastros.alterarPlano(estudio.id, tier, n), "Plano atualizado.");
        }}
      />
      {admins && admins.length > 0 ? (
        <>
          <Opcoes
            rotulo="Resetar senha do administrador"
            opcoes={admins.map((a) => ({ valor: a.id, texto: a.nome }))}
            valor={adminId ?? admins[0].id}
            aoMudar={setAdminId}
          />
          <Campo rotulo="Nova senha (mín. 10 caracteres)" value={senha} onChangeText={setSenha} secureTextEntry autoComplete="new-password" />
          <BotaoConfirmar
            titulo="Resetar senha"
            confirmacao="As sessões abertas desse admin serão encerradas."
            onConfirm={() => {
              const problema = problemaNaSenha(senha);
              if (problema || !adminId) {
                setErro(problema ?? "Escolha o administrador.");
                return;
              }
              setErro(null);
              void executar(() => contas.resetarSenha(adminId, senha), "Senha do administrador redefinida.").then(() => setSenha(""));
            }}
          />
          {env.mfa ? (
            <BotaoConfirmar
              titulo="Resetar verificação em duas etapas"
              confirmacao="Use se o admin perdeu o celular. Ele volta a entrar só com a senha."
              onConfirm={() => {
                if (!adminId) return;
                void executar(() => contas.resetarMfa(adminId), "Autenticador removido; o admin entra só com a senha e pode ativar de novo em Configurações.");
              }}
            />
          ) : null}
        </>
      ) : null}
      {erro ? <Aviso texto={erro} /> : null}
      <BotaoPequeno titulo="Fechar" onPress={() => setAberto(false)} />
    </View>
  );
}
