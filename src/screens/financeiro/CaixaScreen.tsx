import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { SeletorMes } from "../../components/SeletorMes";
import { Aviso, Botao, BotaoConfirmar, Campo, Carregando, Cartao, Indicador, Opcoes, Selo, Txt } from "../../components/ui";
import { dataValida, hojeSP } from "../../domain/agenda";
import { mesDaData } from "../../domain/financeiro";
import type { Mes } from "../../domain/financeiro";
import * as financeiro from "../../services/financeiroService";
import type { FormaPagamento, LinhaCaixa, PainelCaixa } from "../../services/financeiroService";
import { colors, spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { formatarData, formatarMoeda, numeroOuNulo } from "../../utils/validation";

const FORMAS: { valor: FormaPagamento; texto: string }[] = [
  { valor: "PIX", texto: "PIX" },
  { valor: "CARTAO", texto: "Cartão" },
  { valor: "DINHEIRO", texto: "Dinheiro" },
  { valor: "OUTRO", texto: "Outro" },
];

/** ADMIN: entradas (sessões concluídas + lançamentos), saídas e saldo do mês. */
export default function CaixaScreen() {
  const atual = mesDaData(hojeSP());
  const [mes, setMes] = useState<Mes>(atual);
  const [painel, setPainel] = useState<PainelCaixa | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [lancando, setLancando] = useState(false);

  const buscar = useCallback(() => {
    financeiro.caixaDoMes(mes).then(
      (p) => {
        setPainel(p);
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, [mes]);
  useEffect(buscar, [buscar]);

  async function remover(id: string) {
    try {
      await financeiro.removerLancamento(id);
      setAviso("Lançamento removido.");
      buscar();
    } catch (e) {
      setErro(mensagemAmigavel(e));
    }
  }

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <Txt variante="subtitulo">Caixa</Txt>
        {!lancando ? (
          <View style={{ minWidth: 170 }}>
            <Botao titulo="Novo lançamento" onPress={() => setLancando(true)} />
          </View>
        ) : null}
      </View>
      <SeletorMes mes={mes} aoMudar={setMes} atual={atual} />
      {aviso ? <Aviso texto={aviso} tom="success" /> : null}
      {erro ? <Aviso texto={erro} /> : null}
      {lancando ? (
        <FormLancamento
          aoCancelar={() => setLancando(false)}
          aoSalvar={(data) => {
            setLancando(false);
            setAviso("Lançamento registrado.");
            const m = mesDaData(data);
            if (m.ano !== mes.ano || m.mes !== mes.mes) setMes(m);
            else buscar();
          }}
        />
      ) : null}
      {!painel && !erro ? <Carregando /> : null}
      {painel ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
            <Indicador titulo="Entradas" valor={formatarMoeda(painel.totalEntradas)} />
            <Indicador titulo="Saídas" valor={formatarMoeda(painel.totalSaidas)} />
            <Indicador titulo="Saldo" valor={formatarMoeda(painel.saldo)} />
          </View>
          <ListaLinhas titulo="Entradas" linhas={painel.entradas} aoRemover={remover} />
          <ListaLinhas titulo="Saídas" linhas={painel.saidas} aoRemover={remover} />
        </>
      ) : null}
    </>
  );
}

function ListaLinhas({ titulo, linhas, aoRemover }: { titulo: string; linhas: LinhaCaixa[]; aoRemover: (id: string) => void }) {
  return (
    <Cartao>
      <Txt variante="subtitulo">{titulo}</Txt>
      {linhas.length === 0 ? <Txt>Nada neste mês.</Txt> : null}
      {linhas.map((l, i) => (
        <View
          key={l.id ?? `sessao-${i}`}
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            gap: spacing.md,
            paddingVertical: spacing.sm,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            flexWrap: "wrap",
          }}
        >
          <View style={{ flex: 1, minWidth: 180, gap: 2 }}>
            <Txt cor={colors.text}>{l.descricao}</Txt>
            <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
              <Txt variante="legenda">{formatarData(l.data)}</Txt>
              <Selo texto={l.origem === "SESSAO" ? "Sessão" : "Lançamento"} tom={l.origem === "SESSAO" ? "info" : "neutral"} />
              {l.formaPagamento ? <Selo texto={FORMAS.find((f) => f.valor === l.formaPagamento)?.texto ?? l.formaPagamento} /> : null}
            </View>
          </View>
          <Txt variante="rotulo" cor={colors.text}>{formatarMoeda(l.valor)}</Txt>
          {l.id ? (
            <BotaoConfirmar titulo="Remover" confirmacao="Remover lançamento?" onConfirm={() => aoRemover(l.id!)} />
          ) : null}
        </View>
      ))}
    </Cartao>
  );
}

function FormLancamento({ aoCancelar, aoSalvar }: { aoCancelar: () => void; aoSalvar: (data: string) => void }) {
  const [tipo, setTipo] = useState<"ENTRADA" | "SAIDA">("SAIDA");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [forma, setForma] = useState<FormaPagamento>("PIX");
  const [data, setData] = useState(hojeSP());
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar() {
    const v = numeroOuNulo(valor);
    const problema =
      (!descricao.trim() && "Informe a descrição.") ||
      ((v === null || Number.isNaN(v) || v <= 0) && "Informe um valor maior que zero.") ||
      (!dataValida(data) && "Data inválida. Use AAAA-MM-DD.");
    if (problema || v === null) {
      setErro(problema || "Valor inválido.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await financeiro.lancar({ tipo, descricao, valor: v, formaPagamento: forma, data });
      aoSalvar(data);
    } catch (e) {
      setErro(mensagemAmigavel(e));
      setEnviando(false);
    }
  }

  return (
    <Cartao style={{ gap: spacing.md, borderColor: colors.primaryBorder }}>
      <Txt variante="subtitulo">Novo lançamento</Txt>
      <Opcoes
        rotulo="Tipo"
        opcoes={[
          { valor: "SAIDA", texto: "Saída (despesa)" },
          { valor: "ENTRADA", texto: "Entrada" },
        ]}
        valor={tipo}
        aoMudar={setTipo}
      />
      <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} placeholder="Ex.: agulhas, aluguel, venda de produto" />
      <Campo rotulo="Valor (R$)" value={valor} onChangeText={setValor} keyboardType="decimal-pad" />
      <Opcoes rotulo="Forma de pagamento" opcoes={FORMAS} valor={forma} aoMudar={setForma} />
      <Campo rotulo="Data (AAAA-MM-DD)" value={data} onChangeText={setData} keyboardType="numbers-and-punctuation" />
      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="Registrar" onPress={() => void salvar()} carregando={enviando} />
      <Botao titulo="Cancelar" variante="secundario" onPress={aoCancelar} />
    </Cartao>
  );
}
