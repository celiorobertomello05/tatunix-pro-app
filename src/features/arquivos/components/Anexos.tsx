import { useCallback, useEffect, useState } from "react";
import { Image, Linking, Pressable, View } from "react-native";
import * as arquivos from "../services/arquivosService";
import type { Anexo, DonoAnexo, TipoAnexo } from "../services/arquivosService";
import { useApp } from "../../acesso/store/AppStore";
import { colors, radius, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarData } from "../../../shared/utils/validation";
import { Aviso, BotaoConfirmar, BotaoPequeno, Opcoes, Selo, Txt } from "../../../shared/ui";

const NOME_TIPO: Record<TipoAnexo, string> = {
  REFERENCIA: "Referência",
  RESULTADO: "Resultado",
  TERMO: "Termo",
  OUTRO: "Outro",
};

/**
 * Arquivos de um cliente, sessão ou orçamento. Miniaturas e downloads usam URLs
 * assinadas de 5 minutos; nada é público.
 */
export function Anexos({
  dono,
  tipos,
  podeEnviar = true,
  titulo = "Arquivos",
}: {
  dono: DonoAnexo;
  tipos: TipoAnexo[];
  podeEnviar?: boolean;
  titulo?: string;
}) {
  const { acesso } = useApp();
  const [lista, setLista] = useState<(Anexo & { url?: string })[] | null>(null);
  const [tipo, setTipo] = useState<TipoAnexo>(tipos[0]);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const buscar = useCallback(() => {
    arquivos
      .listarAnexos(dono)
      .then(async (l) =>
        Promise.all(
          l.map(async (a) =>
            a.contentType?.startsWith("image/") ? { ...a, url: await arquivos.urlTemporaria("anexos", a.caminho) } : a,
          ),
        ),
      )
      .then(setLista, (e) => setErro(mensagemAmigavel(e)));
  }, [dono]);
  useEffect(buscar, [buscar]);

  async function enviar(origem: "imagem" | "arquivo") {
    if (!acesso?.estudioId) return;
    setErro(null);
    try {
      const a = origem === "imagem" ? await arquivos.escolherImagem() : await arquivos.escolherArquivo();
      if (!a) return;
      setEnviando(true);
      await arquivos.enviarAnexo(acesso.estudioId, dono, tipo, a);
      buscar();
    } catch (e) {
      setErro(mensagemAmigavel(e));
    } finally {
      setEnviando(false);
    }
  }

  async function abrir(a: Anexo) {
    try {
      await Linking.openURL(await arquivos.urlTemporaria("anexos", a.caminho));
    } catch (e) {
      setErro(mensagemAmigavel(e));
    }
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <Txt variante="rotulo">{titulo}</Txt>
      {erro ? <Aviso texto={erro} /> : null}
      {lista && lista.length === 0 ? <Txt variante="legenda">Nenhum arquivo.</Txt> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {(lista ?? []).map((a) => (
          <View
            key={a.id}
            style={{
              width: 150,
              gap: spacing.xs,
              padding: spacing.sm,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface2,
            }}
          >
            <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${a.nomeOriginal}`} onPress={() => void abrir(a)}>
              {a.url ? (
                <Image source={{ uri: a.url }} style={{ width: "100%", height: 100, borderRadius: radius.sm }} resizeMode="cover" />
              ) : (
                <View style={{ height: 100, alignItems: "center", justifyContent: "center" }}>
                  <Txt variante="numero">PDF</Txt>
                </View>
              )}
            </Pressable>
            <Txt variante="legenda" style={{ color: colors.text2 }}>
              {a.nomeOriginal.length > 22 ? `${a.nomeOriginal.slice(0, 20)}…` : a.nomeOriginal}
            </Txt>
            <View style={{ flexDirection: "row", gap: spacing.xs, flexWrap: "wrap", alignItems: "center" }}>
              <Selo texto={NOME_TIPO[a.tipo]} />
              <Txt variante="legenda">{formatarData(a.criadoEm)}</Txt>
            </View>
            <BotaoConfirmar
              titulo="Remover"
              confirmacao="Remover?"
              onConfirm={() => void arquivos.removerAnexo(a.id).then(buscar, (e) => setErro(mensagemAmigavel(e)))}
            />
          </View>
        ))}
      </View>
      {podeEnviar ? (
        <View style={{ gap: spacing.sm }}>
          {tipos.length > 1 ? (
            <Opcoes rotulo="Tipo do arquivo" opcoes={tipos.map((t) => ({ valor: t, texto: NOME_TIPO[t] }))} valor={tipo} aoMudar={setTipo} />
          ) : null}
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            <BotaoPequeno titulo={enviando ? "Enviando…" : "Enviar foto"} tom="primary" onPress={() => void enviar("imagem")} />
            <BotaoPequeno titulo="Enviar PDF ou imagem" onPress={() => void enviar("arquivo")} />
          </View>
          <Txt variante="legenda">Imagem (JPG, PNG, GIF, WEBP) ou PDF, até 10 MB.</Txt>
        </View>
      ) : null}
    </View>
  );
}

/** Mesma lista, aberta só quando o usuário pede (para não carregar arquivos de todos os cartões). */
export function AnexosRecolhiveis(props: Parameters<typeof Anexos>[0]) {
  const [aberto, setAberto] = useState(false);
  if (!aberto) return <BotaoPequeno titulo={props.titulo ?? "Arquivos"} onPress={() => setAberto(true)} />;
  return (
    <View style={{ gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
      <Anexos {...props} />
      <BotaoPequeno titulo="Fechar arquivos" onPress={() => setAberto(false)} />
    </View>
  );
}
