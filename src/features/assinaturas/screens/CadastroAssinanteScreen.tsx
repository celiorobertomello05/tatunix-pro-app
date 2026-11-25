import { useState } from "react";
import { Aviso, Botao, Campo, Txt } from "../../../shared/ui";
import { formatarMoeda } from "../../../shared/utils/validation";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { CabecalhoAcesso, CartaoAcesso } from "../../acesso/components/CartaoAcesso";
import { normalizarCadastro, problemaNoCadastro, textoLimite } from "../domain/assinatura";
import type { AssinaturaCriada, PlanoVenda } from "../domain/assinatura";
import { cadastrar } from "../services/assinaturaService";

/** Cria o estúdio (inativo até o pagamento) e a conta do dono (perfil ADMIN). */
export default function CadastroAssinanteScreen({
  plano,
  aoCriar,
  aoVoltar,
}: {
  plano: PlanoVenda;
  aoCriar: (a: AssinaturaCriada) => void;
  aoVoltar: () => void;
}) {
  const [estudio, setEstudio] = useState("");
  const [telefone, setTelefone] = useState("");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    const dados = {
      plano: plano.tier,
      estudio: { nome: estudio, telefone },
      admin: { nome, email, senha },
    };
    const problema = problemaNoCadastro(dados, confirmacao);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      aoCriar(await cadastrar(normalizarCadastro(dados)));
    } catch (e) {
      setErro(mensagemAmigavel(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <CartaoAcesso largura={440}>
      <CabecalhoAcesso
        titulo="Criar conta do estúdio"
        texto={`Plano ${plano.nome}: ${formatarMoeda(plano.preco_mensal)}/mês, até ${textoLimite(plano.limite_padrao)}`}
      />
      <Campo rotulo="Nome do estúdio" value={estudio} onChangeText={setEstudio} maxLength={150} />
      <Campo rotulo="Telefone (opcional)" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" maxLength={20} />
      <Campo rotulo="Seu nome" value={nome} onChangeText={setNome} maxLength={150} autoComplete="name" />
      <Campo
        rotulo="Seu e-mail (será o seu login)"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
      />
      <Campo rotulo="Senha (mínimo 10)" value={senha} onChangeText={setSenha} secureTextEntry autoComplete="new-password" maxLength={72} />
      <Campo
        rotulo="Confirmar a senha"
        value={confirmacao}
        onChangeText={setConfirmacao}
        secureTextEntry
        autoComplete="new-password"
        maxLength={72}
        onSubmitEditing={() => void enviar()}
      />
      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="CONTINUAR PARA O PAGAMENTO" onPress={() => void enviar()} carregando={enviando} />
      <Botao titulo="Voltar aos planos" variante="secundario" onPress={aoVoltar} desabilitado={enviando} />
      <Txt variante="legenda">O estúdio só fica ativo depois do pagamento.</Txt>
    </CartaoAcesso>
  );
}
