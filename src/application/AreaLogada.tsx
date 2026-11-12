import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "../components/Avatar";
import { Icone } from "../components/Icone";
import type { NomeIcone } from "../components/Icone";
import { Carregando, Fundo } from "../components/ui";
import { NOME_ROTA, rotaPermitida, secoesDoPerfil, temNotificacoes } from "../domain/navegacao";
import type { Rota } from "../domain/navegacao";
import type { MeuAcesso } from "../domain/models";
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
import { BREAKPOINT_SIDEBAR, CONTENT_MAX_WIDTH, SIDEBAR_WIDTH, colors, fonts, radius, spacing } from "../theme";

const FUNDO_APP = require("../../assets/imagens/fundo-app.jpg");

const ICONE_ROTA: Record<Rota, NomeIcone> = {
  painel: "painel",
  agenda: "agenda",
  clientes: "clientes",
  orcamentos: "orcamentos",
  notificacoes: "notificacoes",
  financeiro: "financeiro",
  caixa: "caixa",
  relatorios: "relatorios",
  estoque: "estoque",
  marketing: "marketing",
  avaliacoes: "avaliacoes",
  auditoria: "auditoria",
  estudios: "estudios",
  tatuadores: "tatuadores",
  configuracoes: "configuracoes",
};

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

function BarraLateral({
  acesso,
  atual,
  aoAbrir,
  aoFechar,
}: {
  acesso: MeuAcesso;
  atual: Rota;
  aoAbrir: (r: Rota) => void;
  aoFechar?: () => void;
}) {
  const perfil = acesso.perfil!;
  const marca = (acesso.estudioNome ?? "Tatunix").toUpperCase();
  return (
    <View style={styles.lateral}>
      <View style={styles.logo}>
        <View style={styles.logoIcone}>
          <Text style={{ color: colors.primary, fontFamily: fonts.bold, fontSize: 15 }}>{marca[0]}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.logoNome} numberOfLines={1}>
            {marca}
          </Text>
          <Text style={styles.logoTag}>TATUNIX PRO</Text>
        </View>
        {aoFechar ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar menu" onPress={aoFechar} hitSlop={10}>
            <Icone nome="fechar" tamanho={18} cor={colors.text2} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.sm, gap: 1 }}>
        {secoesDoPerfil(perfil).map((secao, i) => (
          <View key={i} style={{ gap: 1 }}>
            {secao.titulo ? <Text style={styles.separador}>{secao.titulo.toUpperCase()}</Text> : null}
            {secao.rotas.map((r) => {
              const ativo = r === atual;
              return (
                <Pressable
                  key={r}
                  accessibilityRole="link"
                  accessibilityState={{ selected: ativo }}
                  onPress={() => aoAbrir(r)}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.item,
                    hovered && !ativo ? { backgroundColor: "rgba(255,255,255,0.05)" } : null,
                    ativo ? styles.itemAtivo : null,
                  ]}
                >
                  <Icone nome={ICONE_ROTA[r]} tamanho={15} cor={ativo ? colors.primary : colors.text3} />
                  <Text style={[styles.itemTexto, ativo ? { color: colors.primary, fontFamily: fonts.medium } : null]}>
                    {NOME_ROTA[r]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      <View style={styles.rodape}>
        <Avatar nome={acesso.nome} fotoPath={acesso.fotoPath} tamanho={30} />
        <View style={{ flex: 1 }}>
          <Text style={styles.rodapeNome} numberOfLines={1}>
            {acesso.nome}
          </Text>
          <Text style={styles.rodapePerfil}>{perfil}</Text>
        </View>
        <View style={styles.online} accessibilityLabel="Online" />
      </View>
    </View>
  );
}

function BarraSuperior({
  acesso,
  pagina,
  naoLidas,
  compacto,
  aoAbrirMenu,
  aoAbrirNotificacoes,
  aoSair,
}: {
  acesso: MeuAcesso;
  pagina: string;
  naoLidas: number | null;
  compacto: boolean;
  aoAbrirMenu: () => void;
  aoAbrirNotificacoes: () => void;
  aoSair: () => void;
}) {
  const base = acesso.estudioNome ?? "Tatunix Pro";
  return (
    <View style={styles.topo}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flexShrink: 1 }}>
        {compacto ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Abrir menu" onPress={aoAbrirMenu} style={styles.botaoIcone}>
            <Icone nome="menu" tamanho={18} cor={colors.text} />
          </Pressable>
        ) : null}
        <Text style={styles.caminho} numberOfLines={1}>
          {compacto ? null : <Text style={{ color: colors.text3 }}>{base}  /  </Text>}
          <Text style={{ color: colors.text, fontFamily: fonts.semibold }}>{pagina}</Text>
        </Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        {naoLidas !== null ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Notificações: ${naoLidas} não lidas`} onPress={aoAbrirNotificacoes} style={styles.botaoIcone}>
            <Icone nome="notificacoes" tamanho={17} cor={colors.text2} />
            {naoLidas > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeTexto}>{naoLidas > 9 ? "9+" : naoLidas}</Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
        {!compacto ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <Avatar nome={acesso.nome} fotoPath={acesso.fotoPath} tamanho={28} />
            <Text style={{ color: colors.text2, fontFamily: fonts.regular, fontSize: 13 }}>Olá, {acesso.nome}</Text>
          </View>
        ) : null}
        <Pressable accessibilityRole="button" onPress={aoSair} style={styles.sair}>
          <Text style={{ color: colors.text, fontFamily: fonts.medium, fontSize: 13 }}>Sair</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lateral: {
    width: SIDEBAR_WIDTH,
    flex: 1,
    backgroundColor: colors.sidebar,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  logo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: spacing.lg,
    minHeight: 64,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  logoIcone: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  logoNome: { color: colors.text, fontFamily: fonts.bold, fontSize: 12.5, letterSpacing: 1 },
  logoTag: { color: colors.primary, fontFamily: fonts.bold, fontSize: 9, letterSpacing: 2 },
  separador: {
    paddingTop: 14,
    paddingBottom: 5,
    paddingHorizontal: spacing.sm,
    color: colors.text3,
    fontFamily: fonts.semibold,
    fontSize: 10,
    letterSpacing: 1.2,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderLeftWidth: 2,
    borderLeftColor: "transparent",
  },
  itemAtivo: { backgroundColor: colors.primarySubtle, borderLeftColor: colors.primary },
  itemTexto: { color: colors.text3, fontFamily: fonts.regular, fontSize: 13.5 },
  rodape: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rodapeNome: { color: colors.text, fontFamily: fonts.semibold, fontSize: 12.5 },
  rodapePerfil: { color: colors.text3, fontFamily: fonts.regular, fontSize: 10, letterSpacing: 0.5 },
  online: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
  topo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 60,
    paddingHorizontal: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: "rgba(9,9,11,0.75)",
  },
  caminho: { fontFamily: fonts.regular, fontSize: 13, flexShrink: 1 },
  botaoIcone: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeTexto: { color: colors.text, fontFamily: fonts.bold, fontSize: 10 },
  sair: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderMd,
  },
});
