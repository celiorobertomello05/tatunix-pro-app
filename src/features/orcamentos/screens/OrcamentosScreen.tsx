import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { AnexosRecolhiveis } from "../../arquivos/components/Anexos";
import { Aviso, Botao, BotaoConfirmar, BotaoPequeno, Carregando, Cartao, Opcoes, Selo, Txt } from "../../../shared/ui";
import type { StatusOrcamento } from "../../../shared/domain/models";
import { NOME_STATUS_ORCAMENTO, estudioPodeDecidir, tatuadorPodeAlterar } from "../domain/orcamento";
import * as orcamentos from "../services/orcamentosService";
import type { Orcamento } from "../services/orcamentosService";
import { useApp } from "../../acesso/store/AppStore";
import { colors, spacing } from "../../../shared/theme";
import type { Tom } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarData, formatarMoeda } from "../../../shared/utils/validation";
import { useMensagens } from "../../../shared/hooks/useMensagens";
import { DecisaoEstudio } from "../components/DecisaoEstudio";
import { FormOrcamento } from "../components/FormOrcamento";

const TOM: Record<StatusOrcamento, Tom> = {
  PENDENTE: "warning",
  CONTRAPROPOSTA: "info",
  APROVADO: "success",
  NEGADO: "danger",
  CANCELADO: "neutral",
};

type Filtro = "acao" | "todos";

/** TATUADOR envia, corrige e cancela; ADMIN aprova, pede revisão ou nega. */
export default function OrcamentosScreen() {
  const { acesso } = useApp();
  const admin = acesso?.perfil === "ADMIN";
  const [lista, setLista] = useState<Orcamento[] | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("acao");
  const { erro, setErro, aviso, executar: executarAcao } = useMensagens();
  const [editando, setEditando] = useState<Orcamento | "novo" | null>(null);

  const buscar = useCallback(() => {
    orcamentos.listarOrcamentos().then(
      (l) => {
        setLista(l);
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, [setErro]);
  useEffect(buscar, [buscar]);

  const executar = (acao: () => Promise<unknown>, sucesso?: string) => executarAcao(acao, sucesso, buscar);

  if (editando) {
    const existente = editando === "novo" ? null : editando;
    return (
      <FormOrcamento
        orcamento={existente}
        aoCancelar={() => setEditando(null)}
        aoSalvar={async (d) => {
          const ok = await executar(
            () => (existente ? orcamentos.reenviarOrcamento(existente.id, d) : orcamentos.enviarOrcamento(d)),
            existente ? "Orçamento corrigido e reenviado ao estúdio." : "Orçamento enviado ao estúdio.",
          );
          if (ok) setEditando(null);
        }}
      />
    );
  }

  const precisaAcao = (o: Orcamento) => (admin ? estudioPodeDecidir(o.status) : tatuadorPodeAlterar(o.status));
  const visiveis = (lista ?? []).filter((o) => filtro === "todos" || precisaAcao(o));

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <Txt variante="pagina">{admin ? "Orçamentos" : "Meus orçamentos"}</Txt>
        {!admin ? (
          <View style={{ minWidth: 170 }}>
            <Botao titulo="Novo orçamento" onPress={() => setEditando("novo")} />
          </View>
        ) : null}
      </View>
      <Opcoes
        rotulo="Mostrar"
        opcoes={[
          { valor: "acao", texto: admin ? "Pendentes" : "Em andamento" },
          { valor: "todos", texto: "Todos" },
        ]}
        valor={filtro}
        aoMudar={setFiltro}
      />
      {aviso ? <Aviso texto={aviso} tom="success" /> : null}
      {erro ? <Aviso texto={erro} /> : null}
      {!lista && !erro ? <Carregando /> : null}
      {lista && visiveis.length === 0 ? <Txt>Nada por aqui.</Txt> : null}
      {visiveis.map((o) => (
        <Cartao key={o.id}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, flexWrap: "wrap" }}>
            <Txt variante="rotulo" cor={colors.text}>
              {o.clienteNome}
              {admin ? ` · ${o.tatuadorNome}` : ""}
            </Txt>
            <Selo texto={NOME_STATUS_ORCAMENTO[o.status]} tom={TOM[o.status]} />
          </View>
          <Txt>{o.descricao}</Txt>
          <Txt variante="legenda">
            {[
              o.localCorpo,
              o.larguraCm && o.alturaCm ? `${o.larguraCm} × ${o.alturaCm} cm` : null,
              o.valorProposto !== null ? formatarMoeda(o.valorProposto) : null,
              o.prazoEstimado,
              `enviado em ${formatarData(o.criadoEm)}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Txt>
          {o.observacaoTatuador ? <Txt variante="legenda">Obs. do tatuador: {o.observacaoTatuador}</Txt> : null}
          {o.obsEstudio ? <Aviso tom={o.status === "NEGADO" ? "danger" : "info"} texto={`Estúdio: ${o.obsEstudio}`} /> : null}
          <AnexosRecolhiveis
            dono={{ tipo: "orcamento", id: o.id }}
            tipos={["REFERENCIA"]}
            titulo="Imagens de referência"
            podeEnviar={!admin && tatuadorPodeAlterar(o.status)}
          />
          {admin && estudioPodeDecidir(o.status) ? <DecisaoEstudio orcamento={o} executar={executar} /> : null}
          {!admin && tatuadorPodeAlterar(o.status) ? (
            <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
              <BotaoPequeno titulo={o.status === "CONTRAPROPOSTA" ? "Corrigir e reenviar" : "Editar"} tom="primary" onPress={() => setEditando(o)} />
              <BotaoConfirmar
                titulo="Cancelar orçamento"
                confirmacao="Desistir deste orçamento?"
                onConfirm={() => void executar(() => orcamentos.cancelarOrcamento(o.id), "Orçamento cancelado.")}
              />
            </View>
          ) : null}
        </Cartao>
      ))}
    </>
  );
}
