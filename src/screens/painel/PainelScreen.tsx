import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, Carregando, Cartao, Indicador, Selo, Tela, Txt } from "../../components/ui";
import { NOME_PERFIL, PLANOS, diasParaVencer } from "../../domain/acesso";
import type { EstudioResumo, MeuAcesso, ResumoFinanceiro, SessaoDoDia, StatusOrcamento } from "../../domain/models";
import * as painel from "../../services/painelService";
import { useApp } from "../../store/AppStore";
import { colors, spacing } from "../../theme";
import type { Tom } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { formatarData, formatarHora, formatarMoeda } from "../../utils/validation";

/** Painel inicial: o conteúdo muda conforme o perfil; os dados já chegam filtrados pelo RLS. */
export default function PainelScreen() {
  const { acesso, sair } = useApp();
  if (!acesso?.perfil) return <Carregando />;

  return (
    <Tela>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md, flexWrap: "wrap" }}>
        <View style={{ gap: spacing.xs, flexShrink: 1 }}>
          <Txt variante="titulo">Olá, {primeiroNome(acesso.nome)}</Txt>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            <Selo texto={NOME_PERFIL[acesso.perfil]} tom="primary" />
            {acesso.estudioNome ? <Selo texto={acesso.estudioNome} /> : null}
            {acesso.tier ? <Selo texto={`Plano ${PLANOS[acesso.tier].nome}`} tom="info" /> : null}
          </View>
        </View>
        <View style={{ minWidth: 120 }}>
          <Botao titulo="Sair" variante="secundario" onPress={() => void sair()} />
        </View>
      </View>
      {acesso.perfil === "SUPER_ADMIN" ? <PainelPlataforma /> : <PainelEstudio acesso={acesso} />}
    </Tela>
  );
}

function primeiroNome(nome: string | null) {
  return (nome ?? "").trim().split(/\s+/)[0] || "bem-vindo";
}

// ---------------------------------------------------------------------------
// SUPER_ADMIN: estúdios e licenças
// ---------------------------------------------------------------------------
function PainelPlataforma() {
  const [estudios, setEstudios] = useState<EstudioResumo[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    painel.listarEstudios().then(setEstudios, (e) => setErro(mensagemAmigavel(e)));
  }, []);

  if (erro) return <Aviso texto={erro} />;
  if (!estudios) return <Carregando />;

  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const ativos = estudios.filter((e) => e.ativo).length;
  const vencendo = estudios.filter((e) => {
    const d = diasParaVencer(e.dataVencimento, hoje);
    return d !== null && d >= 0 && d <= 7;
  }).length;

  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        <Indicador titulo="Estúdios" valor={String(estudios.length)} detalhe={`${ativos} ativos`} />
        <Indicador titulo="Vencem em até 7 dias" valor={String(vencendo)} />
      </View>
      <Cartao>
        <Txt variante="subtitulo">Estúdios</Txt>
        {estudios.length === 0 ? <Txt>Nenhum estúdio cadastrado ainda.</Txt> : null}
        {estudios.map((e) => {
          const dias = diasParaVencer(e.dataVencimento, hoje);
          const tom: Tom = !e.ativo || (dias !== null && dias < 0) ? "danger" : dias !== null && dias <= 7 ? "warning" : "success";
          return (
            <View key={e.id} style={{ paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
              <Txt variante="rotulo" cor={colors.text}>{e.nome}</Txt>
              <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
                <Selo texto={PLANOS[e.tier].nome} tom="info" />
                <Selo texto={`${e.limiteTatuadores} tatuador(es)`} />
                <Selo texto={!e.ativo ? "Bloqueado" : `Vence ${formatarData(e.dataVencimento)}`} tom={tom} />
              </View>
            </View>
          );
        })}
      </Cartao>
    </>
  );
}

// ---------------------------------------------------------------------------
// ADMIN e TATUADOR: mês, agenda de hoje, orçamentos e notificações
// ---------------------------------------------------------------------------
interface DadosEstudio {
  resumo: ResumoFinanceiro;
  sessoes: SessaoDoDia[];
  orcamentos: Partial<Record<StatusOrcamento, number>>;
  naoLidas: number;
}

const TOM_STATUS: Record<SessaoDoDia["status"], Tom> = {
  AGENDADO: "info",
  CONCLUIDO: "success",
  CANCELADO: "neutral",
  FALTOU: "danger",
};

function PainelEstudio({ acesso }: { acesso: MeuAcesso }) {
  const admin = acesso.perfil === "ADMIN";
  const [dados, setDados] = useState<DadosEstudio | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const buscar = useCallback(() => {
    Promise.all([
      painel.resumoFinanceiroDoMes(),
      painel.sessoesDeHoje(),
      painel.orcamentosPorStatus(),
      painel.notificacoesNaoLidas(),
    ]).then(
      ([resumo, sessoes, orcamentos, naoLidas]) => setDados({ resumo, sessoes, orcamentos, naoLidas }),
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, []);

  useEffect(buscar, [buscar]);

  if (erro) return <Aviso texto={erro} />;
  if (!dados) return <Carregando />;
  const { resumo, sessoes, orcamentos, naoLidas } = dados;

  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        {admin ? (
          <>
            <Indicador titulo="Faturamento do mês" valor={formatarMoeda(resumo.bruto)} detalhe={`${resumo.sessoes} sessões concluídas`} />
            <Indicador titulo="Fica para o estúdio" valor={formatarMoeda(resumo.liquidoEstudio)} />
            <Indicador titulo="Comissões a pagar" valor={formatarMoeda(resumo.comissoes)} />
            <Indicador titulo="Orçamentos pendentes" valor={String(orcamentos.PENDENTE ?? 0)} />
          </>
        ) : (
          <>
            <Indicador titulo="Meus ganhos no mês" valor={formatarMoeda(resumo.comissoes)} detalhe="comissão das sessões concluídas" />
            <Indicador titulo="Receita gerada" valor={formatarMoeda(resumo.bruto)} detalhe={`${resumo.sessoes} sessões`} />
            <Indicador titulo="Orçamentos em revisão" valor={String(orcamentos.CONTRAPROPOSTA ?? 0)} />
          </>
        )}
        <Indicador titulo="Notificações" valor={String(naoLidas)} detalhe="não lidas" />
      </View>

      <Cartao>
        <Txt variante="subtitulo">{admin ? "Agenda de hoje" : "Minha agenda de hoje"}</Txt>
        {sessoes.length === 0 ? <Txt>Nenhuma sessão hoje.</Txt> : null}
        {sessoes.map((s) => (
          <View
            key={s.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.md,
              paddingVertical: spacing.sm,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <View style={{ width: 4, alignSelf: "stretch", borderRadius: 2, backgroundColor: s.corAgenda ?? colors.primary }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variante="rotulo" cor={colors.text}>
                {formatarHora(s.inicio)}–{formatarHora(s.fim)} · {s.clienteNome}
              </Txt>
              <Txt variante="legenda">{admin ? `${s.tatuadorNome} · ` : ""}{formatarMoeda(s.valor)}</Txt>
            </View>
            <Selo texto={s.status} tom={TOM_STATUS[s.status]} />
          </View>
        ))}
      </Cartao>
    </>
  );
}
