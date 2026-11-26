import { useState } from "react";
import { Text, View } from "react-native";
import { Aviso, Botao, BotaoPequeno, Opcoes, Txt } from "../../../shared/ui";
import { colors, spacing } from "../../../shared/theme";
import { formatarMoeda } from "../../../shared/utils/validation";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { CabecalhoAcesso, CartaoAcesso } from "../../acesso/components/CartaoAcesso";
import { FormCartao } from "../components/FormCartao";
import { CodigoQr } from "../../acesso/components/CodigoQr";
import { finalDoCartao, problemaNoCartao } from "../domain/assinatura";
import type { AssinaturaCriada, DadosCartao, MetodoPagamento, PlanoVenda } from "../domain/assinatura";
import { confirmarPix, gerarPix, pagarCartao } from "../services/assinaturaService";

const OPCOES: { valor: MetodoPagamento; texto: string }[] = [
  { valor: "PIX", texto: "Pix" },
  { valor: "CARTAO_CREDITO", texto: "Cartão de crédito" },
  { valor: "CARTAO_DEBITO", texto: "Cartão de débito" },
];

/** Pagamento SIMULADO da assinatura: Pix ou cartão. Aprovado → licença ativa. */
export default function PagamentoScreen({
  plano,
  assinatura,
  aoAprovar,
}: {
  plano: PlanoVenda;
  assinatura: AssinaturaCriada;
  aoAprovar: (vencimento: string | undefined) => void;
}) {
  const [metodo, setMetodo] = useState<MetodoPagamento>("PIX");
  const [pix, setPix] = useState<{ pagamento_id: string; codigo_pix: string } | null>(null);
  const [cartao, setCartao] = useState<DadosCartao>({ nome: "", numero: "", validade: "", cvv: "" });
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function executar(acao: () => Promise<void>) {
    setErro(null);
    setEnviando(true);
    try {
      await acao();
    } catch (e) {
      setErro(mensagemAmigavel(e));
    } finally {
      setEnviando(false);
    }
  }

  function tratar(r: { status: string; vencimento?: string; mensagem?: string }) {
    if (r.status === "APROVADO") aoAprovar(r.vencimento);
    else setErro(r.mensagem ?? "Pagamento recusado. Tente outro cartão.");
  }

  function pagarComCartao() {
    const problema = problemaNoCartao(cartao);
    if (problema) {
      setErro(problema);
      return;
    }
    if (metodo === "PIX") return;
    void executar(async () => tratar(await pagarCartao(assinatura.assinatura_id, metodo, finalDoCartao(cartao.numero))));
  }

  return (
    <CartaoAcesso largura={460}>
      <CabecalhoAcesso titulo="Pagamento da assinatura" texto={`Plano ${plano.nome} (mensal) · ${formatarMoeda(assinatura.valor)}`} />
      <Aviso tom="warning" texto="DEMONSTRAÇÃO: o pagamento é simulado. Nenhum valor é cobrado, o QR Code não é real e o número do cartão não sai do aplicativo." />
      <Opcoes rotulo="Forma de pagamento" opcoes={OPCOES} valor={metodo} aoMudar={(m) => { setMetodo(m); setErro(null); }} />

      {metodo === "PIX" ? (
        pix ? (
          <View style={{ gap: spacing.sm }}>
            <Txt variante="rotulo">Escaneie o QR Code no app do seu banco (demonstração):</Txt>
            <View style={{ alignSelf: "center", padding: spacing.md, backgroundColor: "#FFFFFF", borderRadius: 8 }}>
              <CodigoQr valor={pix.codigo_pix} tamanhoMaximo={200} />
            </View>
            <Txt variante="rotulo">Pix copia e cola:</Txt>
            <Text selectable style={{ color: colors.text, fontFamily: "monospace", fontSize: 13 }}>
              {pix.codigo_pix}
            </Text>
            <Botao
              titulo="SIMULAÇÃO OK · PULAR PASSO"
              carregando={enviando}
              onPress={() => void executar(async () => tratar(await confirmarPix(pix.pagamento_id)))}
            />
          </View>
        ) : (
          <View style={{ gap: spacing.sm }}>
            <Txt>Gere o código Pix e pague no aplicativo do seu banco.</Txt>
            <Botao
              titulo="GERAR CÓDIGO PIX"
              carregando={enviando}
              onPress={() => void executar(async () => setPix(await gerarPix(assinatura.assinatura_id)))}
            />
          </View>
        )
      ) : (
        <View style={{ gap: spacing.md }}>
          <BotaoPequeno
            titulo="Preencher cartão de teste (demonstração)"
            tom="primary"
            onPress={() => setCartao({ nome: "CLIENTE DEMONSTRACAO", numero: "4242 4242 4242 4242", validade: "12/30", cvv: "123" })}
          />
          <FormCartao dados={cartao} aoMudar={setCartao} aoEnviar={pagarComCartao} />
          <Txt variante="legenda">
            Cartão de teste aprovado: 4242 4242 4242 4242. Recusado: 4200 0000 0000 0000. Validade futura e qualquer CVV.
          </Txt>
          <Botao titulo={`SIMULAÇÃO OK · PAGAR ${formatarMoeda(assinatura.valor)}`} carregando={enviando} onPress={pagarComCartao} />
        </View>
      )}
      {erro ? <Aviso texto={erro} /> : null}
    </CartaoAcesso>
  );
}
