import { useCallback, useEffect, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { Avatar } from "../../arquivos/components/Avatar";
import { Aviso, Carregando, Cartao, Indicador, Selo, Txt } from "../../../shared/ui";
import { NOME_STATUS_AGENDA } from "../../agenda/domain/agenda";
import { hojeSP } from "../../../shared/domain/datas";
import { mesDaData } from "../../financeiro/domain/financeiro";
import type { MeuAcesso, ResumoFinanceiro, SessaoDoDia, StatusOrcamento } from "../../../shared/domain/models";
import { caixaDoMes, comissoesDoMes } from "../../financeiro/services/financeiroService";
import type { ComissaoTatuador } from "../../financeiro/services/financeiroService";
import * as painel from "../services/painelService";
import { colors, fonts, spacing } from "../../../shared/theme";
import type { Tom } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarHora, formatarMoeda } from "../../../shared/utils/validation";
import { styles } from "./estilosPainel";

/** Abaixo desta largura as tabelas escondem as colunas secundárias. */
const LARGURA_TABELA_COMPLETA = 700;

interface DadosEstudio {
  resumo: ResumoFinanceiro;
  sessoes: SessaoDoDia[];
  orcamentos: Partial<Record<StatusOrcamento, number>>;
  saldoCaixa: number | null;
  comissoes: ComissaoTatuador[];
}

const TOM_STATUS: Record<SessaoDoDia["status"], Tom> = {
  AGENDADO: "info",
  CONCLUIDO: "success",
  CANCELADO: "neutral",
  FALTOU: "danger",
};

/** Painel do ADMIN e do TATUADOR: indicadores do mês, agenda do dia e comissões. */
export function PainelEstudio({ acesso }: { acesso: MeuAcesso }) {
  const admin = acesso.perfil === "ADMIN";
  const completa = useWindowDimensions().width >= LARGURA_TABELA_COMPLETA;
  const [dados, setDados] = useState<DadosEstudio | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const buscar = useCallback(() => {
    const mes = mesDaData(hojeSP());
    Promise.all([
      painel.resumoFinanceiroDoMes(),
      painel.sessoesDeHoje(),
      painel.orcamentosPorStatus(),
      admin ? caixaDoMes(mes).then((c) => c.saldo) : Promise.resolve(null),
      admin ? comissoesDoMes(mes) : Promise.resolve([]),
    ]).then(
      ([resumo, sessoes, orcamentos, saldoCaixa, comissoes]) => setDados({ resumo, sessoes, orcamentos, saldoCaixa, comissoes }),
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, [admin]);

  useEffect(buscar, [buscar]);

  if (erro) return <Aviso texto={erro} />;
  if (!dados) return <Carregando />;
  const { resumo, sessoes, orcamentos, saldoCaixa, comissoes } = dados;
  const concluidasHoje = sessoes.filter((s) => s.status === "CONCLUIDO");
  const receitaHoje = concluidasHoje.reduce((t, s) => t + (s.valor ?? 0), 0);

  return (
    <>
      <View style={styles.grade}>
        {admin ? (
          <>
            <Indicador titulo="Faturamento do mês" valor={formatarMoeda(resumo.bruto)} detalhe="sessões concluídas" icone="tendencia" destaque />
            <Indicador titulo="Fica pro estúdio" valor={formatarMoeda(resumo.liquidoEstudio)} detalhe="faturamento − comissões" icone="casa" />
            <Indicador titulo="Comissões a pagar" valor={formatarMoeda(resumo.comissoes)} detalhe="aos tatuadores" icone="usuarios" />
            <Indicador titulo="Sessões concluídas" valor={String(resumo.sessoes)} detalhe="no mês" icone="check" />
            <Indicador titulo="Saldo do caixa" valor={formatarMoeda(saldoCaixa)} detalhe="entradas − saídas (com lançamentos)" icone="cartao" />
          </>
        ) : (
          <>
            <Indicador titulo="Meus ganhos no mês" valor={formatarMoeda(resumo.comissoes)} detalhe="comissão das sessões concluídas" icone="tendencia" destaque />
            <Indicador titulo="Receita gerada" valor={formatarMoeda(resumo.bruto)} detalhe="para o estúdio" icone="casa" />
            <Indicador titulo="Sessões concluídas" valor={String(resumo.sessoes)} detalhe="no mês" icone="check" />
            <Indicador titulo="Orçamentos em revisão" valor={String(orcamentos.CONTRAPROPOSTA ?? 0)} detalhe="aguardando você" icone="orcamentos" />
          </>
        )}
      </View>

      <Cartao>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.sm }}>
          <Txt variante="subtitulo">{admin ? "Agenda do Dia" : "Minha Agenda do Dia"}</Txt>
          <Txt variante="legenda">
            {sessoes.length} sessões · {concluidasHoje.length} concluídas · Receita {formatarMoeda(receitaHoje)}
          </Txt>
        </View>
        <View style={[styles.linha, styles.cabecalho]}>
          <Text style={[styles.th, { width: 70 }]}>HORÁRIO</Text>
          <Text style={[styles.th, { flex: 2 }]}>CLIENTE</Text>
          {admin && completa ? <Text style={[styles.th, { flex: 1.5 }]}>PROFISSIONAL</Text> : null}
          <Text style={[styles.th, { flex: 1 }]}>STATUS</Text>
          <Text style={[styles.th, { flex: 1, textAlign: "right" }]}>VALOR</Text>
        </View>
        {sessoes.length === 0 ? <Txt>Nenhuma sessão hoje.</Txt> : null}
        {sessoes.map((s) => (
          <View key={s.id} style={styles.linha}>
            <Text style={[styles.hora, { width: 70 }]}>{formatarHora(s.inicio)}</Text>
            <View style={{ flex: 2 }}>
              <Text style={styles.celulaForte} numberOfLines={1}>
                {s.clienteNome}
              </Text>
              {admin && !completa ? <Text style={styles.celula}>{s.tatuadorNome}</Text> : null}
            </View>
            {admin && completa ? (
              <View style={{ flex: 1.5, flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <View style={[styles.bolinha, { backgroundColor: s.corAgenda ?? colors.primary }]}>
                  <Text style={styles.bolinhaTexto}>{s.tatuadorNome.charAt(0)}</Text>
                </View>
                <Text style={styles.celula} numberOfLines={1}>
                  {s.tatuadorNome}
                </Text>
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Selo texto={NOME_STATUS_AGENDA[s.status].toUpperCase()} tom={TOM_STATUS[s.status]} />
            </View>
            <Text style={[styles.celula, { flex: 1, textAlign: "right" }]}>{formatarMoeda(s.valor)}</Text>
          </View>
        ))}
      </Cartao>

      {admin ? (
        <Cartao>
          <Txt variante="subtitulo">Painel de Tatuadores (a pagar no mês)</Txt>
          <View style={[styles.linha, styles.cabecalho]}>
            <Text style={[styles.th, { flex: 2 }]}>TATUADOR</Text>
            {completa ? <Text style={[styles.th, { flex: 1 }]}>SESSÕES</Text> : null}
            {completa ? <Text style={[styles.th, { flex: 1 }]}>BRUTO</Text> : null}
            <Text style={[styles.th, { flex: 1, textAlign: "right" }]}>COMISSÃO</Text>
          </View>
          {comissoes.length === 0 ? <Txt>Nenhuma sessão concluída neste mês.</Txt> : null}
          {comissoes.map((c) => (
            <View key={c.tatuadorId} style={styles.linha}>
              <View style={{ flex: 2, flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Avatar nome={c.nome} fotoPath={null} tamanho={28} />
                <Text style={styles.celula}>{c.nome}</Text>
              </View>
              {completa ? <Text style={[styles.celula, { flex: 1 }]}>{c.sessoes}</Text> : null}
              {completa ? <Text style={[styles.celula, { flex: 1 }]}>{formatarMoeda(c.bruto)}</Text> : null}
              <Text style={[styles.celula, { flex: 1, textAlign: "right", color: colors.primary, fontFamily: fonts.semibold }]}>
                {formatarMoeda(c.comissao)}
              </Text>
            </View>
          ))}
        </Cartao>
      ) : null}
    </>
  );
}
