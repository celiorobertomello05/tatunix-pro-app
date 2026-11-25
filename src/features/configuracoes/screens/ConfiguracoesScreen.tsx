import { useState } from "react";
import { View } from "react-native";
import { Avatar } from "../../arquivos/components/Avatar";
import { Aviso, Botao, Campo, Cartao, Txt } from "../../../shared/ui";
import { escolherImagem, trocarFoto } from "../../arquivos/services/arquivosService";
import * as cadastros from "../../cadastros/services/cadastrosService";
import { env } from "../../../shared/config/env";
import { useApp } from "../../acesso/store/AppStore";
import { NOME_PERFIL } from "../../acesso/domain/acesso";
import { spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { problemaNaSenha } from "../../../shared/utils/validation";
import { MinhaVerificacao } from "../../acesso/components/MinhaVerificacao";
import { LogoDoEstudio } from "../components/LogoDoEstudio";
import { MeuEstudio } from "../components/MeuEstudio";

/**
 * Perfil e configurações. Todos: conta (com o botão Sair), foto, nome, senha e, com EXPO_PUBLIC_MFA=true,
 * verificação em duas etapas. ADMIN: também contato e metas do estúdio.
 */
export default function ConfiguracoesScreen() {
  const { acesso } = useApp();
  return (
    <>
      <Txt variante="pagina">Configurações</Txt>
      <MinhaConta />
      <MinhaFoto />
      <MeuNome />
      <MinhaSenha />
      {env.mfa ? <MinhaVerificacao /> : null}
      {acesso?.perfil === "ADMIN" && acesso.estudioId ? <LogoDoEstudio estudioId={acesso.estudioId} nome={acesso.estudioNome} /> : null}
      {acesso?.perfil === "ADMIN" && acesso.estudioId ? <MeuEstudio estudioId={acesso.estudioId} /> : null}
    </>
  );
}

/** Quem está logado e o único botão de Sair do app. */
function MinhaConta() {
  const { acesso, sair } = useApp();
  const [saindo, setSaindo] = useState(false);
  return (
    <Cartao style={{ gap: spacing.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <Avatar nome={acesso?.nome ?? null} fotoPath={acesso?.fotoPath ?? null} tamanho={48} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variante="subtitulo">{acesso?.nome ?? ""}</Txt>
          <Txt variante="legenda">
            {acesso?.perfil ? NOME_PERFIL[acesso.perfil] : ""} · {acesso?.estudioNome ?? "Tatunix Pro"}
          </Txt>
        </View>
      </View>
      <Botao
        titulo="Sair da conta"
        variante="secundario"
        carregando={saindo}
        onPress={() => {
          setSaindo(true);
          void sair();
        }}
      />
    </Cartao>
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
