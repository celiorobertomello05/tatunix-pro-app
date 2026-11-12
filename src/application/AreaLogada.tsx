import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Botao, Carregando, Selo, Tela, Txt } from "../components/ui";
import { NOME_PERFIL, PLANOS } from "../domain/acesso";
import { NOME_ROTA, menuDoPerfil, rotaPermitida } from "../domain/navegacao";
import type { Rota } from "../domain/navegacao";
import ConfiguracoesScreen from "../screens/configuracoes/ConfiguracoesScreen";
import EstudiosScreen from "../screens/estudios/EstudiosScreen";
import PainelScreen from "../screens/painel/PainelScreen";
import TatuadoresScreen from "../screens/tatuadores/TatuadoresScreen";
import { useApp } from "../store/AppStore";
import { colors, radius, spacing } from "../theme";

/** Cabeçalho, menu por perfil e a tela escolhida. */
export default function AreaLogada() {
  const { acesso, sair } = useApp();
  const [rota, setRota] = useState<Rota>("painel");
  if (!acesso?.perfil) return <Carregando />;
  const perfil = acesso.perfil;
  const atual = rotaPermitida(perfil, rota);

  return (
    <Tela>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md, flexWrap: "wrap" }}>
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
              <Text style={{ color: ativo ? colors.primary : colors.text2, fontWeight: "700" }}>{NOME_ROTA[r]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {atual === "painel" ? <PainelScreen /> : null}
      {atual === "estudios" ? <EstudiosScreen /> : null}
      {atual === "tatuadores" ? <TatuadoresScreen /> : null}
      {atual === "configuracoes" ? <ConfiguracoesScreen /> : null}
    </Tela>
  );
}
