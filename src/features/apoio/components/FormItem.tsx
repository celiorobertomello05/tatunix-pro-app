import { useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, Campo, Cartao, Txt } from "../../../shared/ui";
import * as apoio from "../services/apoioService";
import type { ItemEstoque } from "../services/apoioService";
import { colors, spacing } from "../../../shared/theme";
import { numeroOuNulo } from "../../../shared/utils/validation";

export function FormItem({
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
