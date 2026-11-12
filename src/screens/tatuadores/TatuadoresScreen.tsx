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
import * as cadastros from "../../services/cadastrosService";
import type { DadosTatuador, Tatuador } from "../../services/cadastrosService";
import * as contas from "../../services/contasService";
import { colors, spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { emailValido, numeroOuNulo, problemaNaSenha } from "../../utils/validation";

const CORES = ["#D4A548", "#EF4444", "#3B82F6", "#22C55E", "#A855F7", "#F97316", "#14B8A6", "#EC4899"];

/** ADMIN: cadastro de tatuadores, comissão, cor na agenda e acesso ao sistema. */
export default function TatuadoresScreen() {
  const [lista, setLista] = useState<Tatuador[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [editando, setEditando] = useState<Tatuador | "novo" | null>(null);

  const buscar = useCallback(() => {
    cadastros.listarTatuadores().then(setLista, (e) => setErro(mensagemAmigavel(e)));
  }, []);
  useEffect(buscar, [buscar]);

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setErro(null);
    setAviso(null);
    try {
      await acao();
      setAviso(sucesso);
      buscar();
      return true;
    } catch (e) {
      setErro(mensagemAmigavel(e));
      return false;
    }
  }

  if (!lista && !erro) return <Carregando />;
  const ativos = (lista ?? []).filter((t) => t.ativo).length;

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <View>
          <Txt variante="subtitulo">Tatuadores</Txt>
          <Txt variante="legenda">{ativos} ativo(s)</Txt>
        </View>
        {!editando ? (
          <View style={{ minWidth: 170 }}>
            <Botao titulo="Novo tatuador" onPress={() => setEditando("novo")} />
          </View>
        ) : null}
      </View>
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <Aviso texto={aviso} tom="success" /> : null}
      {editando ? (
        <FormTatuador
          tatuador={editando === "novo" ? null : editando}
          aoCancelar={() => setEditando(null)}
          aoSalvar={async (dados) => {
            const id = editando === "novo" ? null : editando.id;
            const ok = await executar(() => cadastros.salvarTatuador(id, dados), id ? "Tatuador atualizado." : "Tatuador cadastrado.");
            if (ok) setEditando(null);
          }}
        />
      ) : null}
      {(lista ?? []).map((t) => (
        <Cartao key={t.id} style={!t.ativo ? { opacity: 0.6 } : undefined}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: t.corAgenda ?? colors.primary }} />
            <Txt variante="subtitulo">{t.nome}</Txt>
          </View>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            {t.especialidade ? <Selo texto={t.especialidade} /> : null}
            <Selo texto={`Comissão ${t.percentualComissao ?? 0}%`} tom="primary" />
            <Selo texto={t.usuarioId ? "Com acesso" : "Sem acesso"} tom={t.usuarioId ? "success" : "neutral"} />
            {!t.ativo ? <Selo texto="Desligado" tom="danger" /> : null}
          </View>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap", marginTop: spacing.xs }}>
            {t.ativo ? <BotaoPequeno titulo="Editar" onPress={() => setEditando(t)} /> : null}
            {t.ativo ? (
              <BotaoConfirmar
                titulo="Desligar"
                confirmacao={t.usuarioId ? "Bloqueia o login e encerra as sessões." : "Remover da lista de ativos?"}
                onConfirm={() => void executar(() => contas.desligarTatuador(t.id), `${t.nome} foi desligado.`)}
              />
            ) : (
              <BotaoConfirmar
                titulo="Reativar"
                confirmacao="Conta no limite do plano."
                onConfirm={() => void executar(() => contas.reativarTatuador(t.id), `${t.nome} foi reativado.`)}
              />
            )}
          </View>
          {t.ativo ? <AcessoTatuador tatuador={t} executar={executar} /> : null}
        </Cartao>
      ))}
      {lista && lista.length === 0 ? <Txt>Nenhum tatuador cadastrado ainda.</Txt> : null}
    </>
  );
}

/** Criar o login do tatuador ou redefinir a senha dele. */
function AcessoTatuador({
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
        {temAcesso ? (
          <BotaoConfirmar
            titulo="Resetar verificação em duas etapas"
            confirmacao="Use se o tatuador perdeu o celular. Ele cadastra outro autenticador no próximo login."
            onConfirm={() =>
              void executar(() => contas.resetarMfa(tatuador.usuarioId!), "Autenticador removido; o tatuador cadastra outro ao entrar.")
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

function FormTatuador({
  tatuador,
  aoCancelar,
  aoSalvar,
}: {
  tatuador: Tatuador | null;
  aoCancelar: () => void;
  aoSalvar: (dados: DadosTatuador) => Promise<void>;
}) {
  const [nome, setNome] = useState(tatuador?.nome ?? "");
  const [especialidade, setEspecialidade] = useState(tatuador?.especialidade ?? "");
  const [telefone, setTelefone] = useState(tatuador?.telefone ?? "");
  const [whatsapp, setWhatsapp] = useState(tatuador?.whatsapp ?? "");
  const [email, setEmail] = useState(tatuador?.email ?? "");
  const [instagram, setInstagram] = useState(tatuador?.instagram ?? "");
  const [comissao, setComissao] = useState(tatuador?.percentualComissao?.toString() ?? "");
  const [chavePix, setChavePix] = useState(tatuador?.chavePix ?? "");
  const [cor, setCor] = useState(tatuador?.corAgenda ?? CORES[0]);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar() {
    const percentual = numeroOuNulo(comissao);
    const problema =
      (!nome.trim() && "Informe o nome.") ||
      (email.trim() && !emailValido(email) && "E-mail inválido.") ||
      ((Number.isNaN(percentual) || (percentual !== null && (percentual < 0 || percentual > 100))) &&
        "Comissão deve ser um número de 0 a 100.");
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    await aoSalvar({
      nome,
      especialidade,
      telefone,
      whatsapp,
      email,
      instagram,
      percentualComissao: percentual,
      chavePix,
      corAgenda: cor,
    });
    setEnviando(false);
  }

  return (
    <Cartao style={{ gap: spacing.md, borderColor: colors.primaryBorder }}>
      <Txt variante="subtitulo">{tatuador ? `Editar ${tatuador.nome}` : "Novo tatuador"}</Txt>
      <Campo rotulo="Nome" value={nome} onChangeText={setNome} />
      <Campo rotulo="Especialidade" value={especialidade} onChangeText={setEspecialidade} placeholder="Blackwork, realismo…" />
      <Campo rotulo="Comissão (%)" value={comissao} onChangeText={setComissao} keyboardType="decimal-pad" placeholder="40" />
      <Campo rotulo="Telefone" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" />
      <Campo rotulo="WhatsApp" value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad" />
      <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Campo rotulo="Instagram" value={instagram} onChangeText={setInstagram} autoCapitalize="none" />
      <Campo rotulo="Chave PIX" value={chavePix} onChangeText={setChavePix} autoCapitalize="none" />
      <Opcoes rotulo="Cor na agenda" opcoes={CORES.map((c) => ({ valor: c, texto: "●", cor: c }))} valor={cor} aoMudar={setCor} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: cor }} />
        <Txt variante="legenda">Cor escolhida</Txt>
      </View>
      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="Salvar" onPress={() => void salvar()} carregando={enviando} />
      <Botao titulo="Cancelar" variante="secundario" onPress={aoCancelar} />
    </Cartao>
  );
}
