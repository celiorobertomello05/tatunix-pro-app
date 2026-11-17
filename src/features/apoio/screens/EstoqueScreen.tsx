import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, BotaoConfirmar, BotaoPequeno, Carregando, Cartao, Opcoes, Selo, Txt } from "../../../shared/ui";
import * as apoio from "../services/apoioService";
import type { ItemEstoque } from "../services/apoioService";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarMoeda } from "../../../shared/utils/validation";
import { useMensagens } from "../../../shared/hooks/useMensagens";
import { FormItem } from "../components/FormItem";

type Filtro = "todos" | "repor";

/** ADMIN: itens de estoque, ajuste rápido de quantidade e alerta de reposição. */
export default function EstoqueScreen() {
  const [itens, setItens] = useState<ItemEstoque[] | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const { erro, setErro, executar: executarAcao } = useMensagens();
  const [editando, setEditando] = useState<ItemEstoque | "novo" | null>(null);

  const buscar = useCallback(() => {
    apoio.listarEstoque().then(
      (l) => {
        setItens(l);
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, [setErro]);
  useEffect(buscar, [buscar]);

  const executar = (acao: () => Promise<unknown>, sucesso?: string) => executarAcao(acao, sucesso, buscar);

  const repor = (itens ?? []).filter(apoio.abaixoDoMinimo);
  const visiveis = filtro === "repor" ? repor : (itens ?? []);
  const valorTotal = (itens ?? []).reduce((s, i) => s + (i.precoCusto ?? 0) * i.quantidade, 0);

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <Txt variante="pagina">Estoque</Txt>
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
