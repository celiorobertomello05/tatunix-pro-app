import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { AnexosRecolhiveis } from "../../arquivos/components/Anexos";
import { Aviso, Botao, BotaoConfirmar, BotaoPequeno, Carregando, Cartao, Selo, Txt } from "../../../shared/ui";
import { NOME_STATUS_AGENDA } from "../domain/agenda";
import { dataCurta, hojeSP, partesSP, somarDias } from "../../../shared/domain/datas";
import type { StatusAgendamento } from "../../../shared/domain/models";
import * as agenda from "../services/agendaService";
import type { Sessao } from "../services/agendaService";
import { useApp } from "../../acesso/store/AppStore";
import { colors, spacing } from "../../../shared/theme";
import type { Tom } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarMoeda } from "../../../shared/utils/validation";
import { useMensagens } from "../../../shared/hooks/useMensagens";
import { FormSessao } from "../components/FormSessao";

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
  const { erro, setErro, aviso, setAviso, executar: executarAcao } = useMensagens();
  const [editando, setEditando] = useState<Sessao | "nova" | null>(null);

  const buscar = useCallback(() => {
    agenda.sessoesDoDia(data).then(
      (l) => {
        setSessoes(l);
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, [data, setErro]);
  useEffect(buscar, [buscar]);

  /** Sessão concluída é registro financeiro: só o ADMIN reabre ou remove (o banco também trava). */
  const podeMexerDepois = (s: Sessao) => admin || s.status !== "CONCLUIDO";

  const executar = (acao: () => Promise<unknown>, sucesso?: string) => executarAcao(acao, sucesso, buscar);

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
        <Txt variante="pagina">{admin ? "Agenda do estúdio" : "Minha agenda"}</Txt>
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
