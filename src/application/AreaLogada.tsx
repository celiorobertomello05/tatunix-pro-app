import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BarraLateral } from "../components/moldura/BarraLateral";
import { BarraSuperior } from "../components/moldura/BarraSuperior";
import { Carregando, Fundo } from "../components/ui";
import { NOME_ROTA, rotaPermitida, temNotificacoes } from "../domain/navegacao";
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
import { BREAKPOINT_SIDEBAR, CONTENT_MAX_WIDTH, colors, spacing } from "../theme";

const FUNDO_APP = require("../../assets/imagens/fundo-app.jpg");

/**
 * Moldura da área logada, igual à versão web: barra lateral (240px) com o nome do estúdio,
 * menu com o grupo "Gestão" e o usuário no rodapé; barra superior com o caminho da página,
 * o sino de notificações, "Olá, nome" e Sair. No celular a barra lateral vira menu suspenso.
 */
export default function AreaLogada() {
  const { acesso, sair } = useApp();
  const { width } = useWindowDimensions();
  const [rota, setRota] = useState<Rota>("painel");
  const [menuAberto, setMenuAberto] = useState(false);
  const [naoLidas, setNaoLidas] = useState(0);
  const usuarioId = acesso?.usuarioId;
  const comSino = acesso?.perfil ? temNotificacoes(acesso.perfil) : false;

  // Contador de notificações não lidas, atualizado em tempo real.
  useEffect(() => {
    if (!usuarioId || !comSino) return;
    const atualizar = () => {
      contarNaoLidas().then(setNaoLidas, () => undefined);
    };
    atualizar();
    return aoMudarNotificacoes(usuarioId, atualizar);
  }, [usuarioId, comSino]);

  if (!acesso?.perfil) return <Carregando />;
  const atual = rotaPermitida(acesso.perfil, rota);
  const largo = width >= BREAKPOINT_SIDEBAR;
  const abrir = (r: Rota) => {
    setRota(r);
    setMenuAberto(false);
  };

  return (
    <Fundo imagem={FUNDO_APP}>
      <SafeAreaView style={{ flex: 1, flexDirection: "row" }}>
        {largo ? <BarraLateral acesso={acesso} atual={atual} aoAbrir={abrir} /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <BarraSuperior
            acesso={acesso}
            pagina={NOME_ROTA[atual]}
            naoLidas={comSino ? naoLidas : null}
            compacto={!largo}
            aoAbrirMenu={() => setMenuAberto(true)}
            aoAbrirNotificacoes={() => abrir("notificacoes")}
            aoSair={() => void sair()}
          />
          <ScrollView contentContainerStyle={{ padding: largo ? spacing.xxl : spacing.lg }} keyboardShouldPersistTaps="handled">
            <View style={{ width: "100%", maxWidth: CONTENT_MAX_WIDTH, alignSelf: "center", gap: spacing.lg }}>
              <Conteudo rota={atual} />
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>

      {!largo ? (
        <Modal visible={menuAberto} transparent animationType="fade" onRequestClose={() => setMenuAberto(false)}>
          <View style={{ flex: 1, flexDirection: "row" }}>
            <SafeAreaView style={{ backgroundColor: colors.sidebar }}>
              <BarraLateral acesso={acesso} atual={atual} aoAbrir={abrir} aoFechar={() => setMenuAberto(false)} />
            </SafeAreaView>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fechar menu"
              style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }}
              onPress={() => setMenuAberto(false)}
            />
          </View>
        </Modal>
      ) : null}
    </Fundo>
  );
}

function Conteudo({ rota }: { rota: Rota }) {
  switch (rota) {
    case "painel":
      return <PainelScreen />;
    case "agenda":
      return <AgendaScreen />;
    case "clientes":
      return <ClientesScreen />;
    case "orcamentos":
      return <OrcamentosScreen />;
    case "notificacoes":
      return <NotificacoesScreen />;
    case "financeiro":
      return <FinanceiroScreen />;
    case "caixa":
      return <CaixaScreen />;
    case "relatorios":
      return <RelatoriosScreen />;
    case "estoque":
      return <EstoqueScreen />;
    case "marketing":
      return <MarketingScreen />;
    case "avaliacoes":
      return <AvaliacoesScreen />;
    case "auditoria":
      return <AuditoriaScreen />;
    case "estudios":
      return <EstudiosScreen />;
    case "tatuadores":
      return <TatuadoresScreen />;
    case "configuracoes":
      return <ConfiguracoesScreen />;
  }
}
