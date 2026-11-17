import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BarraLateral } from "./moldura/BarraLateral";
import { BarraSuperior } from "./moldura/BarraSuperior";
import { Carregando, Fundo } from "../shared/ui";
import { NOME_ROTA, rotaPermitida, temNotificacoes } from "./navegacao";
import type { Rota } from "./navegacao";
import AgendaScreen from "../features/agenda/screens/AgendaScreen";
import AuditoriaScreen from "../features/apoio/screens/AuditoriaScreen";
import AvaliacoesScreen from "../features/apoio/screens/AvaliacoesScreen";
import EstoqueScreen from "../features/apoio/screens/EstoqueScreen";
import MarketingScreen from "../features/apoio/screens/MarketingScreen";
import ClientesScreen from "../features/clientes/screens/ClientesScreen";
import ConfiguracoesScreen from "../features/configuracoes/screens/ConfiguracoesScreen";
import EstudiosScreen from "../features/cadastros/screens/EstudiosScreen";
import CaixaScreen from "../features/financeiro/screens/CaixaScreen";
import FinanceiroScreen from "../features/financeiro/screens/FinanceiroScreen";
import RelatoriosScreen from "../features/financeiro/screens/RelatoriosScreen";
import NotificacoesScreen from "../features/notificacoes/screens/NotificacoesScreen";
import OrcamentosScreen from "../features/orcamentos/screens/OrcamentosScreen";
import PainelScreen from "../features/painel/screens/PainelScreen";
import TatuadoresScreen from "../features/cadastros/screens/TatuadoresScreen";
import { aoMudarNotificacoes, contarNaoLidas } from "../features/notificacoes/services/notificacoesService";
import { useApp } from "../features/acesso/store/AppStore";
import { useLarguraTela } from "../shared/hooks/useLarguraTela";
import { CONTENT_MAX_WIDTH, colors, spacing } from "../shared/theme";

const FUNDO_APP = require("../../assets/imagens/fundo-app.jpg");

/**
 * Moldura da área logada, igual à versão web: barra lateral (240px) com o nome do estúdio,
 * menu com o grupo "Gestão" e o usuário no rodapé; barra superior com o caminho da página,
 * o sino de notificações, "Olá, nome" e Sair. No celular a barra lateral vira menu suspenso.
 */
export default function AreaLogada() {
  const { acesso, sair } = useApp();
  const { largo } = useLarguraTela();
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
            <SafeAreaView style={{ backgroundColor: colors.sidebar, flexDirection: "row" }}>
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
