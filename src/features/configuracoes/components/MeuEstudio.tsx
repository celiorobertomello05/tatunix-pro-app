import { useEffect, useState } from "react";
import { Aviso, Botao, Campo, Carregando, Cartao, Txt } from "../../../shared/ui";
import * as cadastros from "../../cadastros/services/cadastrosService";
import type { DadosEstudio } from "../../cadastros/services/cadastrosService";
import { useApp } from "../../acesso/store/AppStore";
import { spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { emailValido, numeroOuNulo } from "../../../shared/utils/validation";

export function MeuEstudio({ estudioId }: { estudioId: string }) {
  const { recarregar } = useApp();
  const [dados, setDados] = useState<DadosEstudio | null>(null);
  const [metaFat, setMetaFat] = useState("");
  const [metaLiq, setMetaLiq] = useState("");
  const [metaSes, setMetaSes] = useState("");
  const [msg, setMsg] = useState<{ texto: string; ok: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    cadastros.carregarMeuEstudio(estudioId).then(
      (d) => {
        setDados(d);
        setMetaFat(d.metaFaturamento?.toString() ?? "");
        setMetaLiq(d.metaLiquido?.toString() ?? "");
        setMetaSes(d.metaSessoes?.toString() ?? "");
      },
      (e) => setMsg({ texto: mensagemAmigavel(e), ok: false }),
    );
  }, [estudioId]);

  if (!dados) return msg ? <Aviso texto={msg.texto} /> : <Carregando />;

  async function salvar() {
    if (!dados) return;
    const fat = numeroOuNulo(metaFat);
    const liq = numeroOuNulo(metaLiq);
    const ses = numeroOuNulo(metaSes);
    const problema =
      (!dados.nome.trim() && "Informe o nome do estúdio.") ||
      (dados.email && !emailValido(dados.email) && "E-mail inválido.") ||
      ([fat, liq, ses].some((n) => Number.isNaN(n) || (n !== null && n < 0)) && "Metas devem ser números positivos.") ||
      (ses !== null && !Number.isInteger(ses) && "A meta de sessões deve ser um número inteiro.");
    if (problema) {
      setMsg({ texto: problema, ok: false });
      return;
    }
    setEnviando(true);
    try {
      await cadastros.salvarMeuEstudio(estudioId, { ...dados, metaFaturamento: fat, metaLiquido: liq, metaSessoes: ses });
      await recarregar();
      setMsg({ texto: "Dados do estúdio salvos.", ok: true });
    } catch (e) {
      setMsg({ texto: mensagemAmigavel(e), ok: false });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Cartao style={{ gap: spacing.md }}>
      <Txt variante="rotulo">Meu estúdio</Txt>
      <Campo rotulo="Nome" value={dados.nome} onChangeText={(nome) => setDados({ ...dados, nome })} />
      <Campo
        rotulo="E-mail"
        value={dados.email ?? ""}
        onChangeText={(email) => setDados({ ...dados, email })}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <Campo rotulo="Telefone" value={dados.telefone ?? ""} onChangeText={(telefone) => setDados({ ...dados, telefone })} keyboardType="phone-pad" />
      <Txt variante="rotulo">Metas do mês (deixe em branco para não usar)</Txt>
      <Campo rotulo="Faturamento (R$)" value={metaFat} onChangeText={setMetaFat} keyboardType="decimal-pad" />
      <Campo rotulo="Líquido do estúdio (R$)" value={metaLiq} onChangeText={setMetaLiq} keyboardType="decimal-pad" />
      <Campo rotulo="Sessões" value={metaSes} onChangeText={setMetaSes} keyboardType="number-pad" />
      {msg ? <Aviso texto={msg.texto} tom={msg.ok ? "success" : "danger"} /> : null}
      <Botao titulo="Salvar estúdio" onPress={() => void salvar()} carregando={enviando} />
    </Cartao>
  );
}
