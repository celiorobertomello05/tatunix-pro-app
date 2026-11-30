import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, BotaoPequeno, Campo, Carregando, Cartao, Indicador, Txt } from "../../../shared/ui";
import { NOME_STATUS_AGENDA } from "../../agenda/domain/agenda";
import { dataValida, hojeSP } from "../../../shared/domain/datas";
import { limitesDoMes, mesDaData, somarMeses } from "../domain/financeiro";
import type { StatusAgendamento } from "../../../shared/domain/models";
import * as financeiro from "../services/financeiroService";
import type { Relatorio } from "../services/financeiroService";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarMoeda } from "../../../shared/utils/validation";

/** ADMIN: faturamento, ticket médio, sessões por status, ranking de tatuadores e principais clientes. */
export default function RelatoriosScreen() {
  const mesAtual = mesDaData(hojeSP());
  const inicial = limitesDoMes(mesAtual);
  const [inicio, setInicio] = useState(inicial.inicio);
  const [fim, setFim] = useState(inicial.fim);
  const [rel, setRel] = useState<Relatorio | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  /** Faz a consulta; o estado só muda quando a resposta chega (usado pelo efeito). */
  const buscar = useCallback((de: string, ate: string) => {
    financeiro.relatorio(de, ate).then(
      (r) => {
        setRel(r);
        setErro(null);
        setCarregando(false);
      },
      (e) => {
        setErro(mensagemAmigavel(e));
        setCarregando(false);
      },
    );
  }, []);

  /** Ação do usuário: valida as datas, liga o indicador e busca. */
  function gerar(de: string, ate: string) {
    if (!dataValida(de) || !dataValida(ate)) {
      setErro("Datas inválidas. Use AAAA-MM-DD.");
      return;
    }
    setCarregando(true);
    buscar(de, ate);
  }

  useEffect(() => {
    const { inicio: de, fim: ate } = limitesDoMes(mesDaData(hojeSP()));
    buscar(de, ate);
  }, [buscar]);

  function periodo(de: string, ate: string) {
    setInicio(de);
    setFim(ate);
    gerar(de, ate);
  }

  const maiorRanking = Math.max(1, ...(rel?.rankingTatuadores.map((t) => t.faturamento) ?? [1]));

  return (
    <>
      <Txt variante="pagina">Relatórios</Txt>
      <Cartao style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
          <BotaoPequeno titulo="Este mês" onPress={() => { const l = limitesDoMes(mesAtual); periodo(l.inicio, l.fim); }} />
          <BotaoPequeno titulo="Mês passado" onPress={() => { const l = limitesDoMes(somarMeses(mesAtual, -1)); periodo(l.inicio, l.fim); }} />
          <BotaoPequeno
            titulo="Últimos 3 meses"
            onPress={() => periodo(limitesDoMes(somarMeses(mesAtual, -2)).inicio, limitesDoMes(mesAtual).fim)}
          />
          <BotaoPequeno titulo={`Ano de ${mesAtual.ano}`} onPress={() => periodo(`${mesAtual.ano}-01-01`, `${mesAtual.ano}-12-31`)} />
        </View>
        <View style={{ flexDirection: "row", gap: spacing.md, flexWrap: "wrap", alignItems: "flex-end" }}>
          <View style={{ flex: 1, minWidth: 140 }}>
            <Campo rotulo="De (AAAA-MM-DD)" value={inicio} onChangeText={setInicio} keyboardType="numbers-and-punctuation" />
          </View>
          <View style={{ flex: 1, minWidth: 140 }}>
            <Campo rotulo="Até (AAAA-MM-DD)" value={fim} onChangeText={setFim} keyboardType="numbers-and-punctuation" />
          </View>
          <BotaoPequeno titulo="Gerar" tom="primary" onPress={() => gerar(inicio, fim)} />
        </View>
      </Cartao>
      {erro ? <Aviso texto={erro} /> : null}
      {carregando && !rel ? <Carregando /> : null}
      {rel ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
            <Indicador titulo="Faturamento" valor={formatarMoeda(rel.faturamento)} />
            <Indicador titulo="Ticket médio" valor={formatarMoeda(rel.ticketMedio)} detalhe={`${rel.sessoesConcluidas} sessões concluídas`} />
            <Indicador titulo="Comissões" valor={formatarMoeda(rel.comissoes)} />
            <Indicador titulo="Líquido" valor={formatarMoeda(rel.faturamento - rel.comissoes)} />
          </View>
          <Cartao>
            <Txt variante="subtitulo">Sessões por status</Txt>
            {Object.keys(rel.porStatus).length === 0 ? <Txt>Nenhuma sessão no período.</Txt> : null}
            {(Object.keys(NOME_STATUS_AGENDA) as StatusAgendamento[])
              .filter((s) => rel.porStatus[s])
              .map((s) => (
                <View key={s} style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, flexWrap: "wrap" }}>
                  <Txt style={{ flexShrink: 1 }}>{NOME_STATUS_AGENDA[s]}</Txt>
                  <Txt cor={colors.text}>{rel.porStatus[s]}</Txt>
                </View>
              ))}
          </Cartao>
          <Cartao style={{ gap: spacing.md }}>
            <Txt variante="subtitulo">Ranking de tatuadores</Txt>
            {rel.rankingTatuadores.length === 0 ? <Txt>Sem sessões concluídas.</Txt> : null}
            {rel.rankingTatuadores.map((t, i) => (
              <View key={`${t.nome}-${i}`} style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, flexWrap: "wrap" }}>
                  <Txt cor={colors.text} style={{ flexShrink: 1 }}>
                    {i + 1}. {t.nome}
                  </Txt>
                  <Txt variante="legenda" style={{ flexShrink: 1 }}>
                    {formatarMoeda(t.faturamento)} · {t.sessoes} sessão(ões)
                  </Txt>
                </View>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surface2 }}>
                  <View
                    style={{
                      width: `${Math.round((t.faturamento / maiorRanking) * 100)}%`,
                      height: "100%",
                      borderRadius: 3,
                      backgroundColor: colors.primary,
                    }}
                  />
                </View>
              </View>
            ))}
          </Cartao>
          <Cartao>
            <Txt variante="subtitulo">Clientes que mais geraram receita</Txt>
            {rel.topClientes.length === 0 ? <Txt>Sem sessões concluídas.</Txt> : null}
            {rel.topClientes.map((c, i) => (
              <View key={`${c.nome}-${i}`} style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, flexWrap: "wrap" }}>
                <Txt style={{ flexShrink: 1 }}>
                  {i + 1}. {c.nome}
                </Txt>
                <Txt variante="legenda" style={{ flexShrink: 1 }}>
                  {formatarMoeda(c.valor)} · {c.sessoes}
                </Txt>
              </View>
            ))}
          </Cartao>
        </>
      ) : null}
    </>
  );
}
