import { useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, Carregando, Txt } from "../../../shared/ui";
import { colors, spacing } from "../../../shared/theme";
import { formatarData, formatarMoeda } from "../../../shared/utils/validation";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { pagamentos } from "../services/plataformaService";
import type { PagamentoAssinatura } from "../services/plataformaService";

const METODO = { PIX: "Pix", CARTAO_CREDITO: "Cartão de crédito", CARTAO_DEBITO: "Cartão de débito" } as const;
const STATUS = { APROVADO: "Aprovado", RECUSADO: "Recusado", PENDENTE: "Pendente" } as const;

/** Pagamentos de uma assinatura, abertos ao tocar na linha. */
export function PagamentosDaAssinatura({ assinaturaId }: { assinaturaId: string }) {
  const [lista, setLista] = useState<PagamentoAssinatura[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    pagamentos(assinaturaId)
      .then(setLista)
      .catch((e: unknown) => setErro(mensagemAmigavel(e)));
  }, [assinaturaId]);

  if (erro) return <Aviso texto={erro} />;
  if (!lista) return <Carregando />;
  if (lista.length === 0) return <Txt variante="legenda">Nenhum pagamento nesta assinatura.</Txt>;
  return (
    <View style={{ gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
      {lista.map((p) => (
        <View key={p.id} style={{ gap: 2 }}>
          <Txt>
            {METODO[p.metodo]} · {formatarMoeda(p.valor)}
          </Txt>
          <Txt variante="legenda">
            {[STATUS[p.status], p.final_cartao ? `final ${p.final_cartao}` : null, p.simulado ? "simulado" : null, formatarData(p.criado_em)]
              .filter(Boolean)
              .join(" · ")}
          </Txt>
        </View>
      ))}
    </View>
  );
}
