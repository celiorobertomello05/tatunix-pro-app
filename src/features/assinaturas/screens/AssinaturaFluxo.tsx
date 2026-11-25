import { useState } from "react";
import { Botao, Txt } from "../../../shared/ui";
import { colors } from "../../../shared/theme";
import { formatarData } from "../../../shared/utils/validation";
import { CabecalhoAcesso, CartaoAcesso } from "../../acesso/components/CartaoAcesso";
import type { AssinaturaCriada, PlanoVenda } from "../domain/assinatura";
import CadastroAssinanteScreen from "./CadastroAssinanteScreen";
import PagamentoScreen from "./PagamentoScreen";
import PlanosScreen from "./PlanosScreen";

type Etapa =
  | { tipo: "planos" }
  | { tipo: "cadastro"; plano: PlanoVenda }
  | { tipo: "pagamento"; plano: PlanoVenda; assinatura: AssinaturaCriada }
  | { tipo: "concluida"; plano: PlanoVenda; vencimento?: string };

/** Planos → cadastro do estúdio → pagamento → assinatura ativa. Aberto pelo login. */
export default function AssinaturaFluxo({ aoSair }: { aoSair: () => void }) {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "planos" });

  switch (etapa.tipo) {
    case "planos":
      return <PlanosScreen aoVoltar={aoSair} aoEscolher={(plano) => setEtapa({ tipo: "cadastro", plano })} />;
    case "cadastro":
      return (
        <CadastroAssinanteScreen
          plano={etapa.plano}
          aoVoltar={() => setEtapa({ tipo: "planos" })}
          aoCriar={(assinatura) => setEtapa({ tipo: "pagamento", plano: etapa.plano, assinatura })}
        />
      );
    case "pagamento":
      return (
        <PagamentoScreen
          plano={etapa.plano}
          assinatura={etapa.assinatura}
          aoAprovar={(vencimento) => setEtapa({ tipo: "concluida", plano: etapa.plano, vencimento })}
        />
      );
    case "concluida":
      return (
        <CartaoAcesso>
          <CabecalhoAcesso
            titulo="Assinatura ativa!"
            texto={`Plano ${etapa.plano.nome} confirmado (pagamento simulado).${
              etapa.vencimento ? ` A licença do seu estúdio vale até ${formatarData(etapa.vencimento)}.` : ""
            }`}
          />
          <Txt cor={colors.text2} style={{ textAlign: "center" }}>
            ✓ Agora é só entrar com o e-mail e a senha que você cadastrou.
          </Txt>
          <Botao titulo="IR PARA O LOGIN" onPress={aoSair} />
        </CartaoAcesso>
      );
  }
}
