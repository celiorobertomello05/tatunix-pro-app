import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { AnexosRecolhiveis } from "../../components/Anexos";
import { Aviso, Botao, BotaoConfirmar, BotaoPequeno, Campo, Carregando, Cartao, Opcoes, Selo, Txt } from "../../components/ui";
import type { StatusOrcamento } from "../../domain/models";
import {
  NOME_STATUS_ORCAMENTO,
  estudioPodeDecidir,
  problemaNoOrcamento,
  tatuadorPodeAlterar,
} from "../../domain/orcamento";
import type { DadosOrcamento } from "../../domain/orcamento";
import * as orcamentos from "../../services/orcamentosService";
import type { Orcamento } from "../../services/orcamentosService";
import { useApp } from "../../store/AppStore";
import { colors, spacing } from "../../theme";
import type { Tom } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { formatarData, formatarMoeda, numeroOuNulo } from "../../utils/validation";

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
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [editando, setEditando] = useState<Orcamento | "novo" | null>(null);

  const buscar = useCallback(() => {
    orcamentos.listarOrcamentos().then(
      (l) => {
        setLista(l);
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, []);
  useEffect(buscar, [buscar]);

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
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
        <Txt variante="subtitulo">{admin ? "Orçamentos" : "Meus orçamentos"}</Txt>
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

function DecisaoEstudio({
  orcamento,
  executar,
}: {
  orcamento: Orcamento;
  executar: (acao: () => Promise<unknown>, sucesso: string) => Promise<boolean>;
}) {
  const [modo, setModo] = useState<"revisao" | "negar" | null>(null);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  if (!modo) {
    return (
      <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
        <BotaoConfirmar
          titulo="Aprovar"
          confirmacao="Aprovar este orçamento?"
          onConfirm={() => void executar(() => orcamentos.aprovarOrcamento(orcamento.id), "Orçamento aprovado; o tatuador foi avisado.")}
        />
        <BotaoPequeno titulo="Pedir revisão" onPress={() => setModo("revisao")} />
        <BotaoPequeno titulo="Negar" tom="danger" onPress={() => setModo("negar")} />
      </View>
    );
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <Campo
        rotulo={modo === "revisao" ? "O que o tatuador deve ajustar?" : "Motivo (opcional)"}
        value={texto}
        onChangeText={setTexto}
        multiline
      />
      {erro ? <Aviso texto={erro} /> : null}
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <BotaoPequeno
          titulo={modo === "revisao" ? "Enviar pedido de revisão" : "Confirmar negação"}
          tom={modo === "revisao" ? "primary" : "danger"}
          onPress={() => {
            if (modo === "revisao" && !texto.trim()) {
              setErro("Explique o que precisa ser ajustado.");
              return;
            }
            void executar(
              () =>
                modo === "revisao"
                  ? orcamentos.pedirRevisao(orcamento.id, texto)
                  : orcamentos.negarOrcamento(orcamento.id, texto),
              modo === "revisao" ? "Revisão pedida ao tatuador." : "Orçamento negado.",
            );
          }}
        />
        <BotaoPequeno titulo="Voltar" onPress={() => setModo(null)} />
      </View>
    </View>
  );
}

function FormOrcamento({
  orcamento,
  aoCancelar,
  aoSalvar,
}: {
  orcamento: Orcamento | null;
  aoCancelar: () => void;
  aoSalvar: (d: DadosOrcamento) => Promise<void>;
}) {
  const [clienteNome, setClienteNome] = useState(orcamento?.clienteNome ?? "");
  const [descricao, setDescricao] = useState(orcamento?.descricao ?? "");
  const [localCorpo, setLocalCorpo] = useState(orcamento?.localCorpo ?? "");
  const [largura, setLargura] = useState(orcamento?.larguraCm?.toString() ?? "");
  const [altura, setAltura] = useState(orcamento?.alturaCm?.toString() ?? "");
  const [valor, setValor] = useState(orcamento?.valorProposto?.toString() ?? "");
  const [prazo, setPrazo] = useState(orcamento?.prazoEstimado ?? "");
  const [obs, setObs] = useState(orcamento?.observacaoTatuador ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    const d: DadosOrcamento = {
      clienteNome,
      descricao,
      localCorpo,
      larguraCm: numeroOuNulo(largura),
      alturaCm: numeroOuNulo(altura),
      valorProposto: numeroOuNulo(valor),
      prazoEstimado: prazo,
      observacaoTatuador: obs,
    };
    const problema = problemaNoOrcamento(d);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    await aoSalvar(d);
    setEnviando(false);
  }

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <BotaoPequeno titulo="← Voltar" onPress={aoCancelar} />
        <Txt variante="subtitulo">{orcamento ? "Corrigir orçamento" : "Novo orçamento"}</Txt>
      </View>
      {orcamento?.obsEstudio ? <Aviso tom="info" texto={`Pedido do estúdio: ${orcamento.obsEstudio}`} /> : null}
      <Cartao style={{ gap: spacing.md }}>
        <Campo rotulo="Cliente" value={clienteNome} onChangeText={setClienteNome} />
        <Campo rotulo="Descrição da tatuagem" value={descricao} onChangeText={setDescricao} multiline />
        <Campo rotulo="Local do corpo" value={localCorpo} onChangeText={setLocalCorpo} />
        <View style={{ flexDirection: "row", gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <Campo rotulo="Largura (cm)" value={largura} onChangeText={setLargura} keyboardType="decimal-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Campo rotulo="Altura (cm)" value={altura} onChangeText={setAltura} keyboardType="decimal-pad" />
          </View>
        </View>
        <Campo rotulo="Valor proposto (R$)" value={valor} onChangeText={setValor} keyboardType="decimal-pad" />
        <Campo rotulo="Prazo estimado" value={prazo} onChangeText={setPrazo} placeholder="Ex.: 2 sessões" />
        <Campo rotulo="Observação para o estúdio" value={obs} onChangeText={setObs} multiline />
        {erro ? <Aviso texto={erro} /> : null}
        <Botao titulo={orcamento ? "Reenviar ao estúdio" : "Enviar ao estúdio"} onPress={() => void enviar()} carregando={enviando} />
      </Cartao>
    </>
  );
}
