import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NOME_ROTA, secoesDoPerfil } from "../navegacao";
import type { Rota } from "../navegacao";
import type { MeuAcesso } from "../../shared/domain/models";
import { ALVO_TOQUE, SIDEBAR_WIDTH, colors, fonts, radius, spacing } from "../../shared/theme";
import { Avatar } from "../../features/arquivos/components/Avatar";
import { Icone } from "../../shared/ui/Icone";
import type { NomeIcone } from "../../shared/ui/Icone";

/** Ícone de cada tela no menu (mesmos desenhos da versão web). */
export const ICONE_ROTA: Record<Rota, NomeIcone> = {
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
 * Barra lateral de 240px: estúdio, menu por perfil (com o grupo "Gestão") e usuário no rodapé.
 * Com `aoFechar` ela está dentro do menu suspenso do celular: itens mais altos, para o dedo.
 */
export function BarraLateral({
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
  const toque = aoFechar ? styles.itemToque : null;
  return (
    <View style={styles.lateral}>
      <View style={styles.logo}>
        <View style={styles.logoIcone}>
          <Text style={{ color: colors.primary, fontFamily: fonts.bold, fontSize: 15 }}>{marca[0]}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.logoNome} numberOfLines={2}>
            {marca}
          </Text>
          <Text style={styles.logoTag}>TATUNIX PRO</Text>
        </View>
        {aoFechar ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar menu" onPress={aoFechar} style={styles.fechar}>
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
                    toque,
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

const styles = StyleSheet.create({
  // Largura fixa e altura esticada pelo pai: com `flex: 1` ela dividia a tela ao meio com o conteúdo.
  lateral: {
    width: SIDEBAR_WIDTH,
    flexShrink: 0,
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
  itemToque: { minHeight: ALVO_TOQUE },
  fechar: { width: ALVO_TOQUE, height: ALVO_TOQUE, marginRight: -spacing.md, alignItems: "center", justifyContent: "center" },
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
});
