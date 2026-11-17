import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Aviso, BotaoPequeno, Carregando, Cartao, Txt } from "../../../shared/ui";
import * as notificacoes from "../services/notificacoesService";
import type { Notificacao } from "../services/notificacoesService";
import { useApp } from "../../acesso/store/AppStore";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";

/** Avisos do usuário (orçamentos, sessões). Atualiza sozinho pelo Realtime. */
export default function NotificacoesScreen() {
  const { acesso } = useApp();
  const [lista, setLista] = useState<Notificacao[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const buscar = useCallback(() => {
    notificacoes.listarNotificacoes().then(setLista, (e) => setErro(mensagemAmigavel(e)));
  }, []);

  useEffect(() => {
    buscar();
    if (!acesso?.usuarioId) return;
    return notificacoes.aoMudarNotificacoes(acesso.usuarioId, buscar);
  }, [buscar, acesso?.usuarioId]);

  async function marcar(acao: () => Promise<void>) {
    try {
      await acao();
      buscar();
    } catch (e) {
      setErro(mensagemAmigavel(e));
    }
  }

  const naoLidas = (lista ?? []).filter((n) => !n.lida).length;

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <Txt variante="pagina">Notificações</Txt>
        {naoLidas > 0 ? (
          <BotaoPequeno titulo="Marcar todas como lidas" onPress={() => void marcar(notificacoes.marcarTodasComoLidas)} />
        ) : null}
      </View>
      {erro ? <Aviso texto={erro} /> : null}
      {!lista && !erro ? <Carregando /> : null}
      {lista && lista.length === 0 ? <Txt>Nenhuma notificação.</Txt> : null}
      {(lista ?? []).map((n) => (
        <Pressable
          key={n.id}
          accessibilityRole="button"
          accessibilityHint={n.lida ? undefined : "Marca como lida"}
          onPress={() => (n.lida ? undefined : void marcar(() => notificacoes.marcarComoLida(n.id)))}
        >
          <Cartao style={n.lida ? { opacity: 0.55 } : { borderColor: colors.primaryBorder }}>
            <Txt cor={colors.text}>{n.mensagem}</Txt>
            <Txt variante="legenda">
              {new Date(n.criadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}
              {n.lida ? "" : " · toque para marcar como lida"}
            </Txt>
          </Cartao>
        </Pressable>
      ))}
    </>
  );
}
