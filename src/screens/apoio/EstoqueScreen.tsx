import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, BotaoConfirmar, BotaoPequeno, Campo, Carregando, Cartao, Opcoes, Selo, Txt } from "../../components/ui";
import * as apoio from "../../services/apoioService";
import type { ItemEstoque } from "../../services/apoioService";
import { colors, spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { formatarMoeda, numeroOuNulo } from "../../utils/validation";

type Filtro = "todos" | "repor";

/** ADMIN: itens de estoque, ajuste rápido de quantidade e alerta de reposição. */
export default function EstoqueScreen() {
  const [itens, setItens] = useState<ItemEstoque[] | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<ItemEstoque | "novo" | null>(null);

  const buscar = useCallback(() => {
    apoio.listarEstoque().then(
      (l) => {
        setItens(l);
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, []);
  useEffect(buscar, [buscar]);

  async function executar(acao: () => Promise<unknown>) {
    try {
      await acao();
      buscar();
      return true;
    } catch (e) {
      setErro(mensagemAmigavel(e));
      return false;
    }
  }

  const repor = (itens ?? []).filter(apoio.abaixoDoMinimo);
  const visiveis = filtro === "repor" ? repor : (itens ?? []);
  const valorTotal = (itens ?? []).reduce((s, i) => s + (i.precoCusto ?? 0) * i.quantidade, 0);

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <Txt variante="subtitulo">Estoque</Txt>
        {!editando ? (
          <View style={{ minWidth: 150 }}>
            <Botao titulo="Novo item" onPress={() => setEditando("novo")} />
          </View>
        ) : null}
      </View>
      {repor.length > 0 ? (
        <Aviso tom="warning" texto={`${repor.length} item(ns) no mínimo ou abaixo: ${repor.map((i) => i.nome).join(", ")}.`} />
      ) : null}
      {erro ? <Aviso texto={erro} /> : null}
      {editando ? (
        <FormItem
          item={editando === "novo" ? null : editando}
          aoCancelar={() => setEditando(null)}
          aoSalvar={async (d) => {
            const ok = await executar(() => apoio.salvarItem(editando === "novo" ? null : editando.id, d));
            if (ok) setEditando(null);
          }}
        />
      ) : null}
      <Opcoes
        rotulo="Mostrar"
        opcoes={[
          { valor: "todos", texto: `Todos (${itens?.length ?? 0})` },
          { valor: "repor", texto: `Para repor (${repor.length})` },
        ]}
        valor={filtro}
        aoMudar={setFiltro}
      />
      {itens ? <Txt variante="legenda">Valor em estoque (custo): {formatarMoeda(valorTotal)}</Txt> : null}
      {!itens && !erro ? <Carregando /> : null}
      {itens && visiveis.length === 0 ? <Txt>Nada por aqui.</Txt> : null}
      {visiveis.map((i) => {
        const baixo = apoio.abaixoDoMinimo(i);
        return (
          <Cartao key={i.id} style={baixo ? { borderColor: colors.warning } : undefined}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, flexWrap: "wrap" }}>
              <Txt variante="rotulo" cor={colors.text}>{i.nome}</Txt>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                {i.categoria ? <Selo texto={i.categoria} /> : null}
                {baixo ? <Selo texto="Repor" tom="warning" /> : null}
              </View>
            </View>
            <Txt variante="legenda">
              Mínimo {i.estoqueMinimo} {i.unidade ?? ""}
              {i.precoCusto !== null ? ` · custo ${formatarMoeda(i.precoCusto)}` : ""}
            </Txt>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
              <BotaoPequeno titulo="−1" onPress={() => void executar(() => apoio.ajustarQuantidade(i.id, i.quantidade - 1))} />
              <Txt variante="numero">
                {i.quantidade} <Txt variante="legenda">{i.unidade ?? ""}</Txt>
              </Txt>
              <BotaoPequeno titulo="+1" onPress={() => void executar(() => apoio.ajustarQuantidade(i.id, i.quantidade + 1))} />
              <BotaoPequeno titulo="Editar" onPress={() => setEditando(i)} />
              <BotaoConfirmar titulo="Remover" confirmacao="Remover item?" onConfirm={() => void executar(() => apoio.removerItem(i.id))} />
            </View>
          </Cartao>
        );
      })}
    </>
  );
}

function FormItem({
  item,
  aoCancelar,
  aoSalvar,
}: {
  item: ItemEstoque | null;
  aoCancelar: () => void;
  aoSalvar: (d: apoio.DadosItem) => Promise<void>;
}) {
  const [nome, setNome] = useState(item?.nome ?? "");
  const [categoria, setCategoria] = useState(item?.categoria ?? "");
  const [quantidade, setQuantidade] = useState(String(item?.quantidade ?? 0));
  const [unidade, setUnidade] = useState(item?.unidade ?? "un");
  const [minimo, setMinimo] = useState(String(item?.estoqueMinimo ?? 0));
  const [custo, setCusto] = useState(item?.precoCusto?.toString() ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar() {
    const q = Number(quantidade);
    const m = Number(minimo);
    const c = numeroOuNulo(custo);
    const problema =
      (!nome.trim() && "Informe o nome do item.") ||
      ((!Number.isInteger(q) || q < 0) && "Quantidade deve ser um número inteiro (0 ou mais).") ||
      ((!Number.isInteger(m) || m < 0) && "Estoque mínimo deve ser um número inteiro (0 ou mais).") ||
      ((Number.isNaN(c) || (c !== null && c < 0)) && "Preço de custo inválido.");
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    await aoSalvar({ nome, categoria, quantidade: q, unidade, estoqueMinimo: m, precoCusto: c });
    setEnviando(false);
  }

  return (
    <Cartao style={{ gap: spacing.md, borderColor: colors.primaryBorder }}>
      <Txt variante="subtitulo">{item ? `Editar ${item.nome}` : "Novo item"}</Txt>
      <Campo rotulo="Nome" value={nome} onChangeText={setNome} placeholder="Ex.: agulha 3RL" />
      <Campo rotulo="Categoria" value={categoria} onChangeText={setCategoria} placeholder="Agulhas, tintas, descartáveis…" />
      <View style={{ flexDirection: "row", gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Campo rotulo="Quantidade" value={quantidade} onChangeText={setQuantidade} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Campo rotulo="Unidade" value={unidade} onChangeText={setUnidade} />
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Campo rotulo="Estoque mínimo" value={minimo} onChangeText={setMinimo} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Campo rotulo="Custo unitário (R$)" value={custo} onChangeText={setCusto} keyboardType="decimal-pad" />
        </View>
      </View>
      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="Salvar" onPress={() => void salvar()} carregando={enviando} />
      <Botao titulo="Cancelar" variante="secundario" onPress={aoCancelar} />
    </Cartao>
  );
}
