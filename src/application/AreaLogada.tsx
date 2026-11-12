import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Avatar } from "../components/Avatar";
import { Botao, Carregando, Selo, Tela, Txt } from "../components/ui";
import { NOME_PERFIL, PLANOS } from "../domain/acesso";
import { NOME_ROTA, menuDoPerfil, rotaPermitida } from "../domain/navegacao";
import type { Rota } from "../domain/navegacao";
import AgendaScreen from "../screens/agenda/AgendaScreen";
import AuditoriaScreen from "../screens/apoio/AuditoriaScreen";
import AvaliacoesScreen from "../screens/apoio/AvaliacoesScreen";
import EstoqueScreen from "../screens/apoio/EstoqueScreen";
import MarketingScreen from "../screens/apoio/MarketingScreen";
import ClientesScreen from "../screens/clientes/ClientesScreen";
import ConfiguracoesScreen from "../screens/configuracoes/ConfiguracoesScreen";
import EstudiosScreen from "../screens/estudios/EstudiosScreen";
import CaixaScreen from "../screens/financeiro/CaixaScreen";
import FinanceiroScreen from "../screens/financeiro/FinanceiroScreen";
import RelatoriosScreen from "../screens/financeiro/RelatoriosScreen";
import NotificacoesScreen from "../screens/notificacoes/NotificacoesScreen";
import OrcamentosScreen from "../screens/orcamentos/OrcamentosScreen";
import PainelScreen from "../screens/painel/PainelScreen";
import TatuadoresScreen from "../screens/tatuadores/TatuadoresScreen";
import { aoMudarNotificacoes, contarNaoLidas } from "../services/notificacoesService";
import { useApp } from "../store/AppStore";
import { colors, radius, spacing } from "../theme";

/** Cabeçalho, menu por perfil e a tela escolhida. */
export default function AreaLogada() {
  const { acesso, sair } = useApp();
  const [rota, setRota] = useState<Rota>("painel");
  const [naoLidas, setNaoLidas] = useState(0);
  const usuarioId = acesso?.usuarioId;
  const temNotificacoes = acesso?.perfil === "ADMIN" || acesso?.perfil === "TATUADOR";

  // Contador de notificações não lidas, atualizado em tempo real.
  useEffect(() => {
    if (!usuarioId || !temNotificacoes) return;
    const atualizar = () => {
      contarNaoLidas().then(setNaoLidas, () => undefined);
    };
    atualizar();
    return aoMudarNotificacoes(usuarioId, atualizar);
  }, [usuarioId, temNotificacoes]);

  if (!acesso?.perfil) return <Carregando />;
  const perfil = acesso.perfil;
  const atual = rotaPermitida(perfil, rota);

  return (
    <Tela>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md, flexWrap: "wrap" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flexShrink: 1 }}>
        <Avatar nome={acesso.nome} fotoPath={acesso.fotoPath} tamanho={48} />
        <View style={{ gap: spacing.xs, flexShrink: 1 }}>
          <Txt variante="titulo">
            Tatunix <Txt variante="titulo" cor={colors.primary}>Pro</Txt>
          </Txt>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            <Selo texto={`${acesso.nome ?? ""} · ${NOME_PERFIL[perfil]}`} tom="primary" />
            {acesso.estudioNome ? <Selo texto={acesso.estudioNome} /> : null}
            {acesso.tier ? <Selo texto={`Plano ${PLANOS[acesso.tier].nome}`} tom="info" /> : null}
          </View>
        </View>
        </View>
        <View style={{ minWidth: 110 }}>
          <Botao titulo="Sair" variante="secundario" onPress={() => void sair()} />
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {menuDoPerfil(perfil).map((r) => {
          const ativo = r === atual;
          return (
            <Pressable
              key={r}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativo }}
              onPress={() => setRota(r)}
              style={{
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
                borderRadius: radius.pill,
                backgroundColor: ativo ? colors.primarySubtle : colors.surface,
                borderWidth: 1,
                borderColor: ativo ? colors.primaryBorder : colors.border,
              }}
            >
              <Text style={{ color: ativo ? colors.primary : colors.text2, fontWeight: "700" }}>
                {NOME_ROTA[r]}
                {r === "notificacoes" && naoLidas > 0 ? ` (${naoLidas})` : ""}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {atual === "painel" ? <PainelScreen /> : null}
      {atual === "agenda" ? <AgendaScreen /> : null}
      {atual === "clientes" ? <ClientesScreen /> : null}
      {atual === "orcamentos" ? <OrcamentosScreen /> : null}
      {atual === "notificacoes" ? <NotificacoesScreen /> : null}
      {atual === "financeiro" ? <FinanceiroScreen /> : null}
      {atual === "caixa" ? <CaixaScreen /> : null}
      {atual === "relatorios" ? <RelatoriosScreen /> : null}
      {atual === "estoque" ? <EstoqueScreen /> : null}
      {atual === "marketing" ? <MarketingScreen /> : null}
      {atual === "avaliacoes" ? <AvaliacoesScreen /> : null}
      {atual === "auditoria" ? <AuditoriaScreen /> : null}
      {atual === "estudios" ? <EstudiosScreen /> : null}
      {atual === "tatuadores" ? <TatuadoresScreen /> : null}
      {atual === "configuracoes" ? <ConfiguracoesScreen /> : null}
    </Tela>
  );
}
