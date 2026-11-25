import { useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, Carregando, Txt } from "../../../shared/ui";
import { colors, spacing } from "../../../shared/theme";
import { formatarMoeda } from "../../../shared/utils/validation";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { CabecalhoAcesso, CartaoAcesso } from "../../acesso/components/CartaoAcesso";
import { CartaoPlano } from "../components/CartaoPlano";
import type { PlanoVenda } from "../domain/assinatura";
import { listarPlanos } from "../services/assinaturaService";

/** Vitrine dos planos, aberta pelo login (sem conta). */
export default function PlanosScreen({ aoEscolher, aoVoltar }: { aoEscolher: (p: PlanoVenda) => void; aoVoltar: () => void }) {
  const [planos, setPlanos] = useState<PlanoVenda[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function carregar() {
    setErro(null);
    setPlanos(null);
    try {
      setPlanos(await listarPlanos());
    } catch (e) {
      setErro(mensagemAmigavel(e));
    }
  }

  useEffect(() => {
    listarPlanos().then(setPlanos, (e: unknown) => setErro(mensagemAmigavel(e)));
  }, []);

  return (
    <CartaoAcesso largura={960}>
      <CabecalhoAcesso
        titulo="Escolha o plano do seu estúdio"
        texto="Cobrança mensal. Pague com Pix, cartão de crédito ou de débito."
      />
      {erro ? (
        <View style={{ gap: spacing.sm }}>
          <Aviso texto={erro} />
          <Botao titulo="Tentar de novo" variante="secundario" onPress={() => void carregar()} />
        </View>
      ) : !planos ? (
        <Carregando />
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md, justifyContent: "center" }}>
          {planos.map((p) => (
            <CartaoPlano key={p.tier} plano={p} aoAssinar={() => aoEscolher(p)} />
          ))}
        </View>
      )}
      <Txt variante="legenda" cor={colors.text3} style={{ textAlign: "center" }}>
        Valores de demonstração. A partir de {planos?.[0] ? formatarMoeda(planos[0].preco_mensal) : "—"} por mês.
      </Txt>
      <Botao titulo="Voltar para o login" variante="secundario" onPress={aoVoltar} />
    </CartaoAcesso>
  );
}
