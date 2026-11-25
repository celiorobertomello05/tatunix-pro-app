import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BarraInferior } from "./moldura/BarraInferior";
import { BarraLateral } from "./moldura/BarraLateral";
import { BarraSuperior } from "./moldura/BarraSuperior";
import { Carregando, Fundo } from "../shared/ui";
import { rotaPermitida, temNotificacoes } from "./navegacao";
import type { Rota } from "./navegacao";
import AgendaScreen from "../features/agenda/screens/AgendaScreen";
import AssinaturasScreen from "../features/assinaturas/screens/AssinaturasScreen";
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
import {
  aoMudarNotificacoes,
  contarNaoLidas,
} from "../features/notificacoes/services/notificacoesService";
import { useApp } from "../features/acesso/store/AppStore";
import { OfertaMfa } from "../features/acesso/components/OfertaMfa";
import { useLarguraTela } from "../shared/hooks/useLarguraTela";
import { CONTENT_MAX_WIDTH, spacing } from "../shared/theme";

const FUNDO_APP = require("../../assets/imagens/fundo-app.jpg");

/**
 * Moldura da área logada, no padrão de app: barra superior (logo e sino) e o conteúdo. Na tela larga
 * (web no computador) o menu fica na barra lateral à esquerda; no celular, na barra inferior. No celular a barra mostra as 4 principais e o botão
 * "Mais" abre o resto. Sair fica em Configurações.
 */
export default function AreaLogada() {
  const { acesso } = useApp();
  const { largo } = useLarguraTela();
  const [rota, setRota] = useState<Rota>("painel");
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

  return (
    <Fundo imagem={FUNDO_APP}>
      <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1 }}>
        <BarraSuperior
          naoLidas={comSino ? naoLidas : null}
          compacto={!largo}
          aoAbrirNotificacoes={() => setRota("notificacoes")}
        />
        <View style={{ flex: 1, flexDirection: "row" }}>
          {largo ? (
            <BarraLateral acesso={acesso} atual={atual} aoAbrir={setRota} />
          ) : null}
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              padding: largo ? spacing.xxl : spacing.lg,
            }}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={{
                width: "100%",
                maxWidth: CONTENT_MAX_WIDTH,
                alignSelf: "center",
                gap: spacing.lg,
              }}
            >
              <OfertaMfa aoAtivar={() => setRota("configuracoes")} />
            <Conteudo rota={atual} />
            </View>
          </ScrollView>
        </View>
        {largo ? null : (
          <BarraInferior acesso={acesso} atual={atual} aoAbrir={setRota} />
        )}
      </SafeAreaView>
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
    case "assinaturas":
      return <AssinaturasScreen />;
    case "estudios":
      return <EstudiosScreen />;
    case "tatuadores":
      return <TatuadoresScreen />;
    case "configuracoes":
      return <ConfiguracoesScreen />;
  }
}
