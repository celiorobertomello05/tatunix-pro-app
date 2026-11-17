import { useEffect, useState } from "react";
import { View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { Aviso, Botao, Campo, Carregando, Cartao, Txt } from "../../components/ui";
import { escolherImagem, trocarFoto } from "../../services/arquivosService";
import * as cadastros from "../../services/cadastrosService";
import type { DadosEstudio } from "../../services/cadastrosService";
import { env } from "../../config/env";
import { useApp } from "../../store/AppStore";
import { spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { emailValido, numeroOuNulo, problemaNaSenha } from "../../utils/validation";
import { MinhaVerificacao } from "./MinhaVerificacao";

/** Todos: nome, senha e, com EXPO_PUBLIC_MFA=true, verificação em duas etapas. ADMIN: também contato e metas do estúdio. */
export default function ConfiguracoesScreen() {
  const { acesso } = useApp();
  return (
    <>
      <Txt variante="pagina">Configurações</Txt>
      <MinhaFoto />
      <MeuNome />
      <MinhaSenha />
      {env.mfa ? <MinhaVerificacao /> : null}
      {acesso?.perfil === "ADMIN" && acesso.estudioId ? <MeuEstudio estudioId={acesso.estudioId} /> : null}
    </>
  );
}

function MinhaFoto() {
  const { acesso, recarregar } = useApp();
  const [msg, setMsg] = useState<{ texto: string; ok: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function escolher() {
    if (!acesso?.usuarioId) return;
    setMsg(null);
    try {
      const a = await escolherImagem();
      if (!a) return;
      setEnviando(true);
      await trocarFoto(acesso.usuarioId, acesso.estudioId, acesso.fotoPath, a);
      await recarregar();
      setMsg({ texto: "Foto atualizada.", ok: true });
    } catch (e) {
      setMsg({ texto: mensagemAmigavel(e), ok: false });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Cartao style={{ gap: spacing.md }}>
      <Txt variante="rotulo">Minha foto</Txt>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.lg }}>
        <Avatar nome={acesso?.nome ?? null} fotoPath={acesso?.fotoPath ?? null} tamanho={72} />
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Txt variante="legenda">JPG, PNG, GIF ou WEBP, até 5 MB. Visível só para quem é do seu estúdio.</Txt>
          <Botao titulo="Escolher foto" variante="secundario" onPress={() => void escolher()} carregando={enviando} />
        </View>
      </View>
      {msg ? <Aviso texto={msg.texto} tom={msg.ok ? "success" : "danger"} /> : null}
    </Cartao>
  );
}

function MeuNome() {
  const { acesso, recarregar } = useApp();
  const [nome, setNome] = useState(acesso?.nome ?? "");
  const [msg, setMsg] = useState<{ texto: string; ok: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar() {
    if (!nome.trim() || !acesso?.usuarioId) {
      setMsg({ texto: "Informe o nome.", ok: false });
      return;
    }
    setEnviando(true);
    try {
      await cadastros.alterarMeuNome(acesso.usuarioId, nome);
      await recarregar();
      setMsg({ texto: "Nome atualizado.", ok: true });
    } catch (e) {
      setMsg({ texto: mensagemAmigavel(e), ok: false });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Cartao style={{ gap: spacing.md }}>
      <Txt variante="rotulo">Meu nome</Txt>
      <Campo rotulo="Nome exibido" value={nome} onChangeText={setNome} />
      {msg ? <Aviso texto={msg.texto} tom={msg.ok ? "success" : "danger"} /> : null}
      <Botao titulo="Salvar nome" onPress={() => void salvar()} carregando={enviando} />
    </Cartao>
  );
}

function MinhaSenha() {
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [msg, setMsg] = useState<{ texto: string; ok: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar() {
    const problema = problemaNaSenha(senha, confirmacao);
    if (problema) {
      setMsg({ texto: problema, ok: false });
      return;
    }
    setEnviando(true);
    try {
      await cadastros.trocarMinhaSenha(senha);
      setSenha("");
      setConfirmacao("");
      setMsg({ texto: "Senha alterada.", ok: true });
    } catch (e) {
      setMsg({ texto: mensagemAmigavel(e), ok: false });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Cartao style={{ gap: spacing.md }}>
      <Txt variante="rotulo">Trocar minha senha</Txt>
      <Campo rotulo="Nova senha (mín. 10 caracteres)" value={senha} onChangeText={setSenha} secureTextEntry autoComplete="new-password" />
      <Campo rotulo="Repita a nova senha" value={confirmacao} onChangeText={setConfirmacao} secureTextEntry autoComplete="new-password" />
      {msg ? <Aviso texto={msg.texto} tom={msg.ok ? "success" : "danger"} /> : null}
      <Botao titulo="Trocar senha" onPress={() => void salvar()} carregando={enviando} />
    </Cartao>
  );
}

function MeuEstudio({ estudioId }: { estudioId: string }) {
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
