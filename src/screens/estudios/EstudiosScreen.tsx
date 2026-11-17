import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import {
  Aviso,
  Botao,
  BotaoConfirmar,
  BotaoPequeno,
  Campo,
  Carregando,
  Cartao,
  Opcoes,
  Selo,
  Txt,
} from "../../components/ui";
import { PLANOS, diasParaVencer } from "../../domain/acesso";
import type { EstudioResumo, Periodicidade, Tier } from "../../domain/models";
import { env } from "../../config/env";
import * as cadastros from "../../services/cadastrosService";
import * as contas from "../../services/contasService";
import { listarEstudios } from "../../services/painelService";
import { colors, spacing } from "../../theme";
import type { Tom } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { emailValido, formatarData, problemaNaSenha } from "../../utils/validation";
import { useMensagens } from "../../hooks/useMensagens";

const OPCOES_TIER = (Object.keys(PLANOS) as Tier[]).map((t) => ({
  valor: t,
  texto: `${PLANOS[t].nome} · R$ ${PLANOS[t].precoMensal}`,
}));
const OPCOES_PERIODO: { valor: Periodicidade; texto: string }[] = [
  { valor: "MENSAL", texto: "Mensal" },
  { valor: "TRIMESTRAL", texto: "Trimestral" },
  { valor: "SEMESTRAL", texto: "Semestral" },
  { valor: "ANUAL", texto: "Anual" },
];

/** SUPER_ADMIN: cadastra estúdios (com o admin), renova licença, muda plano, bloqueia e reseta senha. */
export default function EstudiosScreen() {
  const [estudios, setEstudios] = useState<EstudioResumo[] | null>(null);
  const { erro, setErro, aviso, setAviso, executar: executarAcao } = useMensagens();
  const [criando, setCriando] = useState(false);

  const buscar = useCallback(() => {
    listarEstudios().then(setEstudios, (e) => setErro(mensagemAmigavel(e)));
  }, [setErro]);
  useEffect(buscar, [buscar]);

  const executar = (acao: () => Promise<unknown>, sucesso?: string) => executarAcao(acao, sucesso, buscar);

  if (!estudios && !erro) return <Carregando />;
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <Txt variante="pagina">Estúdios</Txt>
        {!criando ? (
          <View style={{ minWidth: 160 }}>
            <Botao titulo="Novo estúdio" onPress={() => setCriando(true)} />
          </View>
        ) : null}
      </View>
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <Aviso texto={aviso} tom="success" /> : null}
      {criando ? (
        <NovoEstudio
          aoCancelar={() => setCriando(false)}
          aoCriar={() => {
            setCriando(false);
            setAviso("Estúdio e conta do administrador criados.");
            buscar();
          }}
        />
      ) : null}
      {(estudios ?? []).map((e) => {
        const dias = diasParaVencer(e.dataVencimento, hoje);
        const tom: Tom = !e.ativo || (dias !== null && dias < 0) ? "danger" : dias !== null && dias <= 7 ? "warning" : "success";
        return (
          <Cartao key={e.id}>
            <Txt variante="subtitulo">{e.nome}</Txt>
            <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
              <Selo texto={PLANOS[e.tier].nome} tom="info" />
              <Selo texto={`${e.periodicidade ?? "sem periodicidade"}`} />
              <Selo texto={`até ${e.limiteTatuadores} tatuador(es)`} />
              <Selo texto={!e.ativo ? "Bloqueado" : `Vence ${formatarData(e.dataVencimento)}`} tom={tom} />
            </View>
            <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap", marginTop: spacing.xs }}>
              <BotaoConfirmar
                titulo="Renovar licença"
                confirmacao={`Renovar por mais um período ${e.periodicidade?.toLowerCase() ?? ""}?`}
                onConfirm={() => void executar(() => cadastros.renovarLicenca(e.id), `Licença de ${e.nome} renovada.`)}
              />
              <BotaoConfirmar
                titulo={e.ativo ? "Bloquear" : "Ativar"}
                confirmacao={e.ativo ? "Todos do estúdio perdem o acesso na hora." : "Liberar o acesso do estúdio?"}
                onConfirm={() =>
                  void executar(() => cadastros.definirStatusEstudio(e.id, !e.ativo), e.ativo ? "Estúdio bloqueado." : "Estúdio ativado.")
                }
              />
            </View>
            <DetalhesEstudio estudio={e} executar={executar} />
          </Cartao>
        );
      })}
      {estudios && estudios.length === 0 ? <Txt>Nenhum estúdio cadastrado ainda.</Txt> : null}
    </>
  );
}

/** Mudar plano/limite e resetar a senha do admin (abre sob demanda). */
function DetalhesEstudio({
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

function NovoEstudio({ aoCancelar, aoCriar }: { aoCancelar: () => void; aoCriar: () => void }) {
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
