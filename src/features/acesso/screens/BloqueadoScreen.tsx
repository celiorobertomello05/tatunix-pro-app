import { Pressable, Text } from "react-native";
import { Aviso, Txt } from "../../../shared/ui";
import { env } from "../../../shared/config/env";
import { useApp } from "../store/AppStore";
import { colors, fonts, spacing } from "../../../shared/theme";
import { CabecalhoAcesso, CartaoAcesso } from "../components/CartaoAcesso";

/** Conta sem perfil, desativada, ou estúdio inativo/com licença vencida (motivo vem do servidor). */
export default function BloqueadoScreen() {
  const { acesso, sair } = useApp();
  return (
    <CartaoAcesso>
      <CabecalhoAcesso titulo="Acesso indisponível" />
      <Aviso tom="warning" texto={acesso?.motivoBloqueio ?? "Acesso bloqueado."} />
      <Txt variante="legenda" style={{ textAlign: "center" }}>
        Suporte: {env.supportEmail}
      </Txt>
      <Pressable accessibilityRole="button" onPress={() => void sair()} style={{ alignSelf: "center", paddingVertical: spacing.md, paddingHorizontal: spacing.sm }}>
        <Text style={{ color: colors.text2, fontFamily: fonts.regular, fontSize: 12.5 }}>Sair e entrar com outra conta</Text>
      </Pressable>
    </CartaoAcesso>
  );
}
