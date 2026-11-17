import { useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, Campo, Cartao, Opcoes, Txt } from "../../../shared/ui";
import type { DadosTatuador, Tatuador } from "../services/cadastrosService";
import { colors, spacing } from "../../../shared/theme";
import { emailValido, numeroOuNulo } from "../../../shared/utils/validation";

const CORES = ["#D4A548", "#EF4444", "#3B82F6", "#22C55E", "#A855F7", "#F97316", "#14B8A6", "#EC4899"];

export function FormTatuador({
  tatuador,
  aoCancelar,
  aoSalvar,
}: {
  tatuador: Tatuador | null;
  aoCancelar: () => void;
  aoSalvar: (dados: DadosTatuador) => Promise<void>;
}) {
  const [nome, setNome] = useState(tatuador?.nome ?? "");
  const [especialidade, setEspecialidade] = useState(tatuador?.especialidade ?? "");
  const [telefone, setTelefone] = useState(tatuador?.telefone ?? "");
  const [whatsapp, setWhatsapp] = useState(tatuador?.whatsapp ?? "");
  const [email, setEmail] = useState(tatuador?.email ?? "");
  const [instagram, setInstagram] = useState(tatuador?.instagram ?? "");
  const [comissao, setComissao] = useState(tatuador?.percentualComissao?.toString() ?? "");
  const [chavePix, setChavePix] = useState(tatuador?.chavePix ?? "");
  const [cor, setCor] = useState(tatuador?.corAgenda ?? CORES[0]);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar() {
    const percentual = numeroOuNulo(comissao);
    const problema =
      (!nome.trim() && "Informe o nome.") ||
      (email.trim() && !emailValido(email) && "E-mail inválido.") ||
      ((Number.isNaN(percentual) || (percentual !== null && (percentual < 0 || percentual > 100))) &&
        "Comissão deve ser um número de 0 a 100.");
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    await aoSalvar({
      nome,
      especialidade,
      telefone,
      whatsapp,
      email,
      instagram,
      percentualComissao: percentual,
      chavePix,
      corAgenda: cor,
    });
    setEnviando(false);
  }

  return (
    <Cartao style={{ gap: spacing.md, borderColor: colors.primaryBorder }}>
      <Txt variante="subtitulo">{tatuador ? `Editar ${tatuador.nome}` : "Novo tatuador"}</Txt>
      <Campo rotulo="Nome" value={nome} onChangeText={setNome} />
      <Campo rotulo="Especialidade" value={especialidade} onChangeText={setEspecialidade} placeholder="Blackwork, realismo…" />
      <Campo rotulo="Comissão (%)" value={comissao} onChangeText={setComissao} keyboardType="decimal-pad" placeholder="40" />
      <Campo rotulo="Telefone" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" />
      <Campo rotulo="WhatsApp" value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad" />
      <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Campo rotulo="Instagram" value={instagram} onChangeText={setInstagram} autoCapitalize="none" />
      <Campo rotulo="Chave PIX" value={chavePix} onChangeText={setChavePix} autoCapitalize="none" />
      <Opcoes rotulo="Cor na agenda" opcoes={CORES.map((c) => ({ valor: c, texto: "●", cor: c }))} valor={cor} aoMudar={setCor} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: cor }} />
        <Txt variante="legenda">Cor escolhida</Txt>
      </View>
      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="Salvar" onPress={() => void salvar()} carregando={enviando} />
      <Botao titulo="Cancelar" variante="secundario" onPress={aoCancelar} />
    </Cartao>
  );
}
