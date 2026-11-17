import { useEffect, useState } from "react";
import { View } from "react-native";
import { BarraMeta, SeletorMes } from "../components/SeletorMes";
import { Aviso, Carregando, Cartao, Indicador, Txt } from "../../../shared/ui";
import { hojeSP } from "../../../shared/domain/datas";
import { mesDaData, progressoMeta } from "../domain/financeiro";
import type { Mes } from "../domain/financeiro";
import type { ResumoFinanceiro } from "../../../shared/domain/models";
import * as financeiro from "../services/financeiroService";
import type { ComissaoTatuador, Metas } from "../services/financeiroService";
import { useApp } from "../../acesso/store/AppStore";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarMoeda } from "../../../shared/utils/validation";

interface Dados {
  resumo: ResumoFinanceiro;
  comissoes: ComissaoTatuador[];
  metas: Metas;
}

/** ADMIN: faturamento, comissões e líquido do mês, metas e quanto pagar a cada tatuador. */
export default function FinanceiroScreen() {
  const { acesso } = useApp();
  const atual = mesDaData(hojeSP());
  const [mes, setMes] = useState<Mes>(atual);
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const estudioId = acesso?.estudioId;

  useEffect(() => {
    if (!estudioId) return;
    let ativo = true;
    Promise.all([financeiro.resumoDoMes(mes), financeiro.comissoesDoMes(mes), financeiro.metasDoEstudio(estudioId)]).then(
      ([resumo, comissoes, metas]) => {
        if (!ativo) return;
        setDados({ resumo, comissoes, metas });
        setErro(null);
      },
      (e) => ativo && setErro(mensagemAmigavel(e)),
    );
    return () => {
      ativo = false;
    };
  }, [mes, estudioId]);

  const mesmoMes = mes.ano === atual.ano && mes.mes === atual.mes;

  return (
    <>
      <Txt variante="pagina">Financeiro</Txt>
      <SeletorMes mes={mes} aoMudar={setMes} atual={atual} />
      {erro ? <Aviso texto={erro} /> : null}
      {!dados && !erro ? <Carregando /> : null}
      {dados ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
            <Indicador titulo="Faturamento bruto" valor={formatarMoeda(dados.resumo.bruto)} detalhe={`${dados.resumo.sessoes} sessões concluídas`} />
            <Indicador titulo="Comissões" valor={formatarMoeda(dados.resumo.comissoes)} />
            <Indicador titulo="Líquido do estúdio" valor={formatarMoeda(dados.resumo.liquidoEstudio)} />
          </View>

          {mesmoMes ? <MetasDoMes resumo={dados.resumo} metas={dados.metas} /> : null}

          <Cartao>
            <Txt variante="subtitulo">Comissões por tatuador</Txt>
            {dados.comissoes.length === 0 ? <Txt>Nenhuma sessão concluída neste mês.</Txt> : null}
            {dados.comissoes.map((c) => (
              <View
                key={c.tatuadorId}
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  gap: spacing.md,
                  paddingVertical: spacing.sm,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                  flexWrap: "wrap",
                }}
              >
                <View>
                  <Txt variante="rotulo" cor={colors.text}>{c.nome}</Txt>
                  <Txt variante="legenda">
                    {c.sessoes} sessão(ões) · gerou {formatarMoeda(c.bruto)}
                  </Txt>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Txt variante="legenda">a pagar</Txt>
                  <Txt variante="numero" cor={colors.primary}>{formatarMoeda(c.comissao)}</Txt>
                </View>
              </View>
            ))}
          </Cartao>
        </>
      ) : null}
    </>
  );
}

function MetasDoMes({ resumo, metas }: { resumo: ResumoFinanceiro; metas: Metas }) {
  const fat = progressoMeta(resumo.bruto, metas.faturamento);
  const liq = progressoMeta(resumo.liquidoEstudio ?? 0, metas.liquido);
  const ses = progressoMeta(resumo.sessoes, metas.sessoes);
  if (fat === null && liq === null && ses === null) {
    return <Txt variante="legenda">Sem metas definidas. Defina em Configurações → Meu estúdio.</Txt>;
  }
  return (
    <Cartao style={{ gap: spacing.md }}>
      <Txt variante="subtitulo">Metas do mês</Txt>
      {fat !== null ? (
        <BarraMeta titulo="Faturamento" realizado={formatarMoeda(resumo.bruto)} meta={formatarMoeda(metas.faturamento)} progresso={fat} />
      ) : null}
      {liq !== null ? (
        <BarraMeta titulo="Líquido" realizado={formatarMoeda(resumo.liquidoEstudio)} meta={formatarMoeda(metas.liquido)} progresso={liq} />
      ) : null}
      {ses !== null ? (
        <BarraMeta titulo="Sessões" realizado={String(resumo.sessoes)} meta={String(metas.sessoes)} progresso={ses} />
      ) : null}
    </Cartao>
  );
}
