import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { Aviso, Carregando, Cartao, Indicador, Selo, TituloPagina, Txt } from "../../components/ui";
import { NOME_STATUS_AGENDA, hojeSP } from "../../domain/agenda";
import { PLANOS, diasParaVencer } from "../../domain/acesso";
import { mesDaData } from "../../domain/financeiro";
import type { EstudioResumo, MeuAcesso, ResumoFinanceiro, SessaoDoDia, StatusOrcamento } from "../../domain/models";
import { caixaDoMes, comissoesDoMes } from "../../services/financeiroService";
import type { ComissaoTatuador } from "../../services/financeiroService";
import * as painel from "../../services/painelService";
import { useLarguraTela } from "../../hooks/useLarguraTela";
import { useApp } from "../../store/AppStore";
import { colors, fonts, spacing } from "../../theme";
import type { Tom } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { formatarData, formatarHora, formatarMoeda } from "../../utils/validation";

/** Abaixo desta largura as tabelas escondem as colunas secundárias. */
const LARGURA_TABELA_COMPLETA = 700;

/** Dashboard: o conteúdo muda conforme o perfil; os dados já chegam filtrados pelo RLS. */
export default function PainelScreen() {
  const { acesso } = useApp();
  if (!acesso?.perfil) return <Carregando />;
  const hoje = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
  const titulo =
    acesso.perfil === "SUPER_ADMIN" ? "Painel da Plataforma" : acesso.perfil === "ADMIN" ? "Painel de Estúdio" : "Meu Painel";

  return (
    <>
      <TituloPagina titulo={titulo} subtitulo={`Olá, ${acesso.nome ?? ""} · ${hoje.charAt(0).toUpperCase()}${hoje.slice(1)}`} />
      {acesso.perfil === "SUPER_ADMIN" ? <PainelPlataforma /> : <PainelEstudio acesso={acesso} />}
    </>
  );
}

// ---------------------------------------------------------------------------
// SUPER_ADMIN: estúdios e licenças
// ---------------------------------------------------------------------------
function PainelPlataforma() {
  const { compacto } = useLarguraTela();
  const [estudios, setEstudios] = useState<EstudioResumo[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    painel.listarEstudios().then(setEstudios, (e) => setErro(mensagemAmigavel(e)));
  }, []);

  if (erro) return <Aviso texto={erro} />;
  if (!estudios) return <Carregando />;

  const hoje = hojeSP();
  const ativos = estudios.filter((e) => e.ativo).length;
  const vencendo = estudios.filter((e) => {
    const d = diasParaVencer(e.dataVencimento, hoje);
    return d !== null && d >= 0 && d <= 7;
  }).length;
  const receita = estudios.filter((e) => e.ativo).reduce((s, e) => s + PLANOS[e.tier].precoMensal, 0);

  return (
    <>
      <View style={styles.grade}>
        <Indicador titulo="Estúdios" valor={String(estudios.length)} detalhe={`${ativos} ativos`} icone="estudios" destaque />
        <Indicador titulo="Receita mensal (planos)" valor={formatarMoeda(receita)} detalhe="estúdios ativos" icone="tendencia" />
        <Indicador titulo="Vencem em até 7 dias" valor={String(vencendo)} detalhe="licenças" icone="agenda" />
      </View>
      <Cartao>
        <Txt variante="subtitulo">Estúdios e licenças</Txt>
        {estudios.length === 0 ? <Txt>Nenhum estúdio cadastrado ainda.</Txt> : null}
        {estudios.map((e) => {
          const dias = diasParaVencer(e.dataVencimento, hoje);
          const tom: Tom = !e.ativo || (dias !== null && dias < 0) ? "danger" : dias !== null && dias <= 7 ? "warning" : "success";
          return (
            // No celular a linha vira um bloco: nome em cima e os selos embaixo, quebrando linha.
            <View key={e.id} style={[styles.linha, compacto ? styles.linhaEmpilhada : null]}>
              <Text style={[styles.celulaForte, compacto ? null : { flex: 2 }]}>{e.nome}</Text>
              <View style={compacto ? styles.selosEmpilhados : { flex: 1 }}>
                <Selo texto={PLANOS[e.tier].nome} tom="info" />
                {compacto ? <Selo texto={`${e.limiteTatuadores} tatuador(es)`} /> : null}
                {compacto ? <Selo texto={!e.ativo ? "Bloqueado" : `Vence ${formatarData(e.dataVencimento)}`} tom={tom} /> : null}
              </View>
              {compacto ? null : (
                <>
                  <Text style={[styles.celula, { flex: 1 }]}>{e.limiteTatuadores} tatuador(es)</Text>
                  <View style={{ flex: 1 }}>
                    <Selo texto={!e.ativo ? "Bloqueado" : `Vence ${formatarData(e.dataVencimento)}`} tom={tom} />
                  </View>
                </>
              )}
            </View>
          );
        })}
      </Cartao>
    </>
  );
}

// ---------------------------------------------------------------------------
// ADMIN e TATUADOR: indicadores do mês, agenda do dia e comissões
// ---------------------------------------------------------------------------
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

function PainelEstudio({ acesso }: { acesso: MeuAcesso }) {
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

const styles = StyleSheet.create({
  grade: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  linha: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: 12,
    paddingHorizontal: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  linhaEmpilhada: { flexDirection: "column", alignItems: "flex-start", gap: spacing.sm },
  selosEmpilhados: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  cabecalho: { borderTopWidth: 0, paddingVertical: spacing.sm },
  th: { color: colors.text3, fontFamily: fonts.semibold, fontSize: 10.5, letterSpacing: 1 },
  hora: { color: colors.primary, fontFamily: fonts.bold, fontSize: 14 },
  celula: { color: colors.text2, fontFamily: fonts.regular, fontSize: 13 },
  celulaForte: { color: colors.text, fontFamily: fonts.semibold, fontSize: 13.5 },
  bolinha: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  bolinhaTexto: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 11 },
});
