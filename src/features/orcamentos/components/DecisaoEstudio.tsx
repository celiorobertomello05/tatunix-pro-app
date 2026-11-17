import { useState } from "react";
import { View } from "react-native";
import { Aviso, BotaoConfirmar, BotaoPequeno, Campo } from "../../../shared/ui";
import * as orcamentos from "../services/orcamentosService";
import type { Orcamento } from "../services/orcamentosService";
import { spacing } from "../../../shared/theme";

export function DecisaoEstudio({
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
