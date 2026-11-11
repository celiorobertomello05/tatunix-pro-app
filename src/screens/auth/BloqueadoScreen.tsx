import { View } from "react-native";
import { Aviso, Botao, Cartao, Tela, Txt } from "../../components/ui";
import { env } from "../../config/env";
import { useApp } from "../../store/AppStore";
import { spacing } from "../../theme";

/** Conta sem perfil, desativada, ou estúdio inativo/com licença vencida (motivo vem do servidor). */
export default function BloqueadoScreen() {
  const { acesso, sair } = useApp();
  return (
    <Tela centralizar>
      <View style={{ width: "100%", maxWidth: 440, alignSelf: "center", gap: spacing.lg }}>
        <Txt variante="titulo">Acesso indisponível</Txt>
        <Cartao style={{ gap: spacing.md }}>
          <Aviso tom="warning" texto={acesso?.motivoBloqueio ?? "Acesso bloqueado."} />
          <Txt>Suporte: {env.supportEmail}</Txt>
          <Botao titulo="Sair" variante="secundario" onPress={() => void sair()} />
        </Cartao>
      </View>
    </Tela>
  );
}
