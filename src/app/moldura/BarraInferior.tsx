import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NOME_PERFIL } from "../../features/acesso/domain/acesso";
import { Avatar } from "../../features/arquivos/components/Avatar";
import type { MeuAcesso } from "../../shared/domain/models";
import { useLarguraTela } from "../../shared/hooks/useLarguraTela";
import { Icone } from "../../shared/ui/Icone";
import type { NomeIcone } from "../../shared/ui/Icone";
import { ALVO_TOQUE, LARGURA_ABA, colors, fonts, radius, spacing } from "../../shared/theme";
import { NOME_ROTA, abasDoPerfil } from "../navegacao";
import type { Rota } from "../navegacao";

/** Ícone de cada tela na barra (mesmos desenhos da versão web). */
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
  assinaturas: "financeiro",
  tatuadores: "tatuadores",
  configuracoes: "configuracoes",
};

/**
 * Barra inferior de navegação, como nos apps de celular. Quando todas as telas do perfil cabem
 * (computador), todas ficam na barra; senão ficam as 4 principais e o botão "Mais" abre o resto.
 */
export function BarraInferior({ acesso, atual, aoAbrir }: { acesso: MeuAcesso; atual: Rota; aoAbrir: (r: Rota) => void }) {
  const { largura } = useLarguraTela();
  const { bottom } = useSafeAreaInsets();
  const [maisAberto, setMaisAberto] = useState(false);
  const { abas, mais } = abasDoPerfil(acesso.perfil!, Math.floor(largura / LARGURA_ABA));
  const rotasDoMais = mais.flatMap((s) => s.rotas);

  const abrir = (r: Rota) => {
    setMaisAberto(false);
    aoAbrir(r);
  };

  return (
    <>
      <View accessibilityRole="tablist" style={[styles.barra, { paddingBottom: Math.max(bottom, spacing.xs) }]}>
        {abas.map((r) => (
          <Aba key={r} rotulo={NOME_ROTA[r]} icone={ICONE_ROTA[r]} ativa={r === atual} aoTocar={() => abrir(r)} />
        ))}
        {rotasDoMais.length > 0 ? (
          <Aba rotulo="Mais" icone="menu" ativa={maisAberto || rotasDoMais.includes(atual)} aoTocar={() => setMaisAberto(true)} />
        ) : null}
      </View>

      <Modal visible={maisAberto} transparent animationType="fade" onRequestClose={() => setMaisAberto(false)}>
        <View style={styles.fundoFolha}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fechar"
            style={StyleSheet.absoluteFill}
            onPress={() => setMaisAberto(false)}
          />
          <View style={[styles.folha, { paddingBottom: bottom + spacing.lg }]}>
            <View style={styles.cabecalho}>
              <Avatar nome={acesso.nome} fotoPath={acesso.fotoPath} tamanho={36} />
              <View style={{ flex: 1 }}>
                <Text style={styles.nome} numberOfLines={1}>
                  {acesso.nome}
                </Text>
                <Text style={styles.detalhe} numberOfLines={1}>
                  {NOME_PERFIL[acesso.perfil!]} · {acesso.estudioNome ?? "Tatunix Pro"}
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={() => setMaisAberto(false)} style={styles.fechar}>
                <Icone nome="fechar" tamanho={18} cor={colors.text2} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.sm }}>
              {mais.map((secao, i) => (
                <View key={i}>
                  {secao.titulo ? <Text style={styles.separador}>{secao.titulo.toUpperCase()}</Text> : null}
                  {secao.rotas.map((r) => {
                    const ativa = r === atual;
                    return (
                      <Pressable
                        key={r}
                        accessibilityRole="link"
                        accessibilityState={{ selected: ativa }}
                        onPress={() => abrir(r)}
                        style={[styles.item, ativa ? styles.itemAtivo : null]}
                      >
                        <Icone nome={ICONE_ROTA[r]} tamanho={18} cor={ativa ? colors.primary : colors.text3} />
                        <Text style={[styles.itemTexto, ativa ? { color: colors.primary, fontFamily: fonts.medium } : null]}>
                          {NOME_ROTA[r]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

function Aba({ rotulo, icone, ativa, aoTocar }: { rotulo: string; icone: NomeIcone; ativa: boolean; aoTocar: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={rotulo}
      accessibilityState={{ selected: ativa }}
      onPress={aoTocar}
      style={({ hovered }: { hovered?: boolean }) => [styles.aba, hovered && !ativa ? styles.abaHover : null]}
    >
      <View style={[styles.marca, ativa ? { backgroundColor: colors.primary } : null]} />
      <Icone nome={icone} tamanho={20} cor={ativa ? colors.primary : colors.text3} />
      <Text style={[styles.abaTexto, ativa ? styles.abaTextoAtivo : null]} numberOfLines={1}>
        {rotulo}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  barra: {
    flexDirection: "row",
    justifyContent: "center",
    backgroundColor: colors.barra,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  aba: {
    flex: 1,
    maxWidth: 120,
    minHeight: ALVO_TOQUE + 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 2,
    paddingBottom: spacing.xs,
  },
  abaHover: { backgroundColor: "rgba(255,255,255,0.04)" },
  // Traço dourado em cima da aba ativa (o mesmo destaque da antiga barra lateral).
  marca: { position: "absolute", top: 0, left: "25%", right: "25%", height: 2, borderRadius: 1 },
  abaTexto: { color: colors.text3, fontFamily: fonts.regular, fontSize: 10.5 },
  abaTextoAtivo: { color: colors.primary, fontFamily: fonts.semibold },
  fundoFolha: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  folha: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "80%",
    alignSelf: "center",
    backgroundColor: colors.barra,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cabecalho: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  nome: { color: colors.text, fontFamily: fonts.semibold, fontSize: 14 },
  detalhe: { color: colors.text3, fontFamily: fonts.regular, fontSize: 11.5 },
  fechar: { width: ALVO_TOQUE, height: ALVO_TOQUE, alignItems: "center", justifyContent: "center" },
  separador: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    color: colors.text3,
    fontFamily: fonts.semibold,
    fontSize: 10,
    letterSpacing: 1.2,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: ALVO_TOQUE + 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  itemAtivo: { backgroundColor: colors.primarySubtle },
  itemTexto: { color: colors.text2, fontFamily: fonts.regular, fontSize: 15 },
});
