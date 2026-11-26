import { useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, Cartao, Txt } from "../../../shared/ui";
import { spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { LogoEstudio } from "../../arquivos/components/LogoEstudio";
import { escolherImagem, logoDoEstudio, trocarLogo } from "../../arquivos/services/arquivosService";
import { useApp } from "../../acesso/store/AppStore";

/** ADMIN: troca o logo do estúdio (aparece no menu lateral no lugar da inicial). */
export function LogoDoEstudio({ estudioId, nome }: { estudioId: string; nome: string | null }) {
  const { recarregar } = useApp();
  const [versao, setVersao] = useState(0);
  const [msg, setMsg] = useState<{ texto: string; ok: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function escolher() {
    const a = await escolherImagem();
    if (!a) return;
    setMsg(null);
    setEnviando(true);
    try {
      await trocarLogo(estudioId, await logoDoEstudio(estudioId), a);
      setVersao((v) => v + 1);
      await recarregar();
      setMsg({ texto: "Logo atualizado.", ok: true });
    } catch (e) {
      setMsg({ texto: mensagemAmigavel(e), ok: false });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Cartao style={{ gap: spacing.md }}>
      <Txt variante="rotulo">Logo do estúdio</Txt>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.lg }}>
        <LogoEstudio estudioId={estudioId} nome={nome} tamanho={72} versao={versao} />
        <View style={{ flex: 1, gap: spacing.sm }}>
          <Txt variante="legenda">JPG, PNG, GIF ou WEBP, até 5 MB. Aparece no menu para todos do estúdio.</Txt>
          <Botao titulo="Escolher logo" variante="secundario" onPress={() => void escolher()} carregando={enviando} />
        </View>
      </View>
      {msg ? <Aviso texto={msg.texto} tom={msg.ok ? "success" : "danger"} /> : null}
    </Cartao>
  );
}
