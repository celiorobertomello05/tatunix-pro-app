import { useState } from "react";
import { Aviso, Botao, Campo, Cartao, Opcoes, Txt } from "../../../shared/ui";
import { dataValida, hojeSP } from "../../../shared/domain/datas";
import * as financeiro from "../services/financeiroService";
import type { FormaPagamento } from "../services/financeiroService";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { numeroOuNulo } from "../../../shared/utils/validation";

export const FORMAS: { valor: FormaPagamento; texto: string }[] = [
  { valor: "PIX", texto: "PIX" },
  { valor: "CARTAO", texto: "Cartão" },
  { valor: "DINHEIRO", texto: "Dinheiro" },
  { valor: "OUTRO", texto: "Outro" },
];

export function FormLancamento({ aoCancelar, aoSalvar }: { aoCancelar: () => void; aoSalvar: (data: string) => void }) {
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
