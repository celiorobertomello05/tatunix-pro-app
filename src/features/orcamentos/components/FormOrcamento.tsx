import { useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, BotaoPequeno, Campo, Cartao, Txt } from "../../../shared/ui";
import { problemaNoOrcamento } from "../domain/orcamento";
import type { DadosOrcamento } from "../domain/orcamento";
import type { Orcamento } from "../services/orcamentosService";
import { spacing } from "../../../shared/theme";
import { numeroOuNulo } from "../../../shared/utils/validation";

export function FormOrcamento({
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
