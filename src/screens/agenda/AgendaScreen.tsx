import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { AnexosRecolhiveis } from "../../components/Anexos";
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
import {
  NOME_STATUS_AGENDA,
  dataCurta,
  dataValida,
  hojeSP,
  instante,
  partesSP,
  problemaNoHorario,
  somarDias,
} from "../../domain/agenda";
import type { StatusAgendamento } from "../../domain/models";
import * as agenda from "../../services/agendaService";
import type { Sessao } from "../../services/agendaService";
import { buscarClientes } from "../../services/clientesService";
import type { Cliente } from "../../services/clientesService";
import { useApp } from "../../store/AppStore";
import { colors, spacing } from "../../theme";
import type { Tom } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { formatarMoeda, numeroOuNulo } from "../../utils/validation";

const TOM_STATUS: Record<StatusAgendamento, Tom> = {
  AGENDADO: "info",
  CONCLUIDO: "success",
  CANCELADO: "neutral",
  FALTOU: "danger",
};

/** Agenda do dia: ADMIN vê todos os tatuadores; TATUADOR, só a própria. Conflito de horário é barrado pelo banco. */
export default function AgendaScreen() {
  const { acesso } = useApp();
  const admin = acesso?.perfil === "ADMIN";
  const [data, setData] = useState(hojeSP());
  const [sessoes, setSessoes] = useState<Sessao[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [editando, setEditando] = useState<Sessao | "nova" | null>(null);

  const buscar = useCallback(() => {
    agenda.sessoesDoDia(data).then(
      (l) => {
        setSessoes(l);
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, [data]);
  useEffect(buscar, [buscar]);

  /** Sessão concluída é registro financeiro: só o ADMIN reabre ou remove (o banco também trava). */
  const podeMexerDepois = (s: Sessao) => admin || s.status !== "CONCLUIDO";

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setAviso(null);
    try {
      await acao();
      setAviso(sucesso);
      buscar();
    } catch (e) {
      setErro(mensagemAmigavel(e));
    }
  }

  if (editando) {
    return (
      <FormSessao
        sessao={editando === "nova" ? null : editando}
        dataInicial={data}
        admin={admin}
        aoVoltar={(mensagem, novaData) => {
          setEditando(null);
          setAviso(mensagem ?? null);
          if (novaData && novaData !== data) setData(novaData);
          else buscar();
        }}
      />
    );
  }

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <Txt variante="subtitulo">{admin ? "Agenda do estúdio" : "Minha agenda"}</Txt>
        <View style={{ minWidth: 160 }}>
          <Botao titulo="Nova sessão" onPress={() => setEditando("nova")} />
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        <BotaoPequeno titulo="◀ Anterior" onPress={() => setData(somarDias(data, -1))} />
        <BotaoPequeno titulo="Hoje" tom="primary" onPress={() => setData(hojeSP())} />
        <BotaoPequeno titulo="Próximo ▶" onPress={() => setData(somarDias(data, 1))} />
        <Txt variante="rotulo" cor={colors.text}>{dataCurta(data)}</Txt>
      </View>
      {aviso ? <Aviso texto={aviso} tom="success" /> : null}
      {erro ? <Aviso texto={erro} /> : null}
      {!sessoes && !erro ? <Carregando /> : null}
      {sessoes && sessoes.length === 0 ? <Txt>Nenhuma sessão neste dia.</Txt> : null}
      {(sessoes ?? []).map((s) => (
        <Cartao key={s.id}>
          <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
            <View style={{ width: 4, alignSelf: "stretch", borderRadius: 2, backgroundColor: s.corAgenda ?? colors.primary }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variante="rotulo" cor={colors.text}>
                {partesSP(s.inicio).hora}–{partesSP(s.fim).hora} · {s.clienteNome}
              </Txt>
              <Txt variante="legenda">
                {admin ? `${s.tatuadorNome} · ` : ""}
                {formatarMoeda(s.valor)}
                {s.descricao ? ` · ${s.descricao}` : ""}
              </Txt>
            </View>
            <Selo texto={NOME_STATUS_AGENDA[s.status]} tom={TOM_STATUS[s.status]} />
          </View>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            {s.status === "AGENDADO" ? (
              <>
                <BotaoPequeno
                  titulo="Concluir"
                  tom="success"
                  onPress={() => void executar(() => agenda.mudarStatus(s.id, "CONCLUIDO"), "Sessão concluída.")}
                />
                <BotaoPequeno titulo="Faltou" onPress={() => void executar(() => agenda.mudarStatus(s.id, "FALTOU"), "Falta registrada.")} />
                <BotaoPequeno titulo="Editar" onPress={() => setEditando(s)} />
                <BotaoConfirmar
                  titulo="Cancelar"
                  confirmacao="Cancelar esta sessão?"
                  onConfirm={() => void executar(() => agenda.mudarStatus(s.id, "CANCELADO"), "Sessão cancelada.")}
                />
              </>
            ) : podeMexerDepois(s) ? (
              <BotaoPequeno
                titulo="Voltar para agendado"
                onPress={() => void executar(() => agenda.mudarStatus(s.id, "AGENDADO"), "Sessão reaberta.")}
              />
            ) : null}
            {podeMexerDepois(s) ? (
              <BotaoConfirmar
                titulo="Remover"
                confirmacao="Remover da agenda?"
                onConfirm={() => void executar(() => agenda.removerSessao(s.id), "Sessão removida.")}
              />
            ) : (
              <Txt variante="legenda">Sessão concluída: só o dono do estúdio altera.</Txt>
            )}
          </View>
          <AnexosRecolhiveis dono={{ tipo: "agendamento", id: s.id }} tipos={["REFERENCIA", "RESULTADO", "TERMO", "OUTRO"]} titulo="Fotos e arquivos da sessão" />
        </Cartao>
      ))}
    </>
  );
}

function FormSessao({
  sessao,
  dataInicial,
  admin,
  aoVoltar,
}: {
  sessao: Sessao | null;
  dataInicial: string;
  admin: boolean;
  aoVoltar: (mensagem?: string, data?: string) => void;
}) {
  const inicio = sessao ? partesSP(sessao.inicio) : null;
  const fim = sessao ? partesSP(sessao.fim) : null;
  const [tatuadores, setTatuadores] = useState<{ id: string; nome: string; cor: string | null }[] | null>(null);
  const [tatuadorId, setTatuadorId] = useState(sessao?.tatuadorId ?? "");
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(
    sessao ? { id: sessao.clienteId, nome: sessao.clienteNome } : null,
  );
  const [busca, setBusca] = useState("");
  const [resultados, setResultados] = useState<Cliente[]>([]);
  const [data, setData] = useState(inicio?.data ?? dataInicial);
  const [horaInicio, setHoraInicio] = useState(inicio?.hora ?? "10:00");
  const [horaFim, setHoraFim] = useState(fim?.hora ?? "12:00");
  const [valor, setValor] = useState(sessao?.valor?.toString() ?? "");
  const [descricao, setDescricao] = useState(sessao?.descricao ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    agenda.tatuadoresAtivos().then(
      (lista) => {
        setTatuadores(lista);
        // TATUADOR só enxerga o próprio cadastro: já fica escolhido.
        setTatuadorId((atual) => atual || lista[0]?.id || "");
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, []);

  useEffect(() => {
    if (busca.trim().length < 2) return;
    const espera = setTimeout(() => {
      buscarClientes(busca).then((l) => setResultados(l.slice(0, 8)), (e) => setErro(mensagemAmigavel(e)));
    }, 300);
    return () => clearTimeout(espera);
  }, [busca]);

  async function salvar() {
    const v = numeroOuNulo(valor);
    const problema =
      (!tatuadorId && "Escolha o tatuador.") ||
      (!cliente && "Escolha o cliente.") ||
      problemaNoHorario(data, horaInicio, horaFim) ||
      ((Number.isNaN(v) || (v !== null && v < 0)) && "Valor inválido.");
    if (problema || !cliente) {
      setErro(problema || "Escolha o cliente.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await agenda.salvarSessao(sessao?.id ?? null, {
        tatuadorId,
        clienteId: cliente.id,
        inicio: instante(data, horaInicio),
        fim: instante(data, horaFim),
        valor: v,
        descricao,
      });
      aoVoltar(sessao ? "Sessão atualizada." : "Sessão agendada.", data);
    } catch (e) {
      setErro(mensagemAmigavel(e));
      setEnviando(false);
    }
  }

  if (!tatuadores && !erro) return <Carregando />;

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <BotaoPequeno titulo="← Voltar" onPress={() => aoVoltar()} />
        <Txt variante="subtitulo">{sessao ? "Editar sessão" : "Nova sessão"}</Txt>
      </View>
      <Cartao style={{ gap: spacing.md }}>
        {admin && tatuadores ? (
          <Opcoes
            rotulo="Tatuador"
            opcoes={tatuadores.map((t) => ({ valor: t.id, texto: t.nome }))}
            valor={tatuadorId}
            aoMudar={setTatuadorId}
          />
        ) : null}
        {admin && tatuadores?.length === 0 ? <Aviso tom="warning" texto="Cadastre um tatuador antes de agendar." /> : null}

        <Txt variante="rotulo">Cliente</Txt>
        {cliente ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <Selo texto={cliente.nome} tom="primary" />
            <BotaoPequeno titulo="Trocar" onPress={() => setCliente(null)} />
          </View>
        ) : (
          <>
            <Campo rotulo="Buscar cliente (nome, telefone ou CPF)" value={busca} onChangeText={setBusca} />
            {resultados.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                onPress={() => {
                  setCliente({ id: c.id, nome: c.nome });
                  setResultados([]);
                  setBusca("");
                }}
                style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
              >
                <Txt cor={colors.text}>{c.nome}</Txt>
                {c.telefone ? <Txt variante="legenda">{c.telefone}</Txt> : null}
              </Pressable>
            ))}
            {busca.trim().length >= 2 && resultados.length === 0 ? (
              <Txt variante="legenda">Nenhum cliente encontrado. Cadastre-o em Clientes.</Txt>
            ) : null}
          </>
        )}

        <Campo rotulo="Data (AAAA-MM-DD)" value={data} onChangeText={setData} keyboardType="numbers-and-punctuation" />
        {dataValida(data) ? <Txt variante="legenda">{dataCurta(data)}</Txt> : null}
        <View style={{ flexDirection: "row", gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <Campo rotulo="Início (HH:MM)" value={horaInicio} onChangeText={setHoraInicio} keyboardType="numbers-and-punctuation" />
          </View>
          <View style={{ flex: 1 }}>
            <Campo rotulo="Fim (HH:MM)" value={horaFim} onChangeText={setHoraFim} keyboardType="numbers-and-punctuation" />
          </View>
        </View>
        <Campo rotulo="Valor (R$)" value={valor} onChangeText={setValor} keyboardType="decimal-pad" />
        <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} placeholder="Ex.: fechamento de braço" />
        {erro ? <Aviso texto={erro} /> : null}
        <Botao titulo="Salvar" onPress={() => void salvar()} carregando={enviando} />
      </Cartao>
    </>
  );
}
