import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { logoDoEstudio, urlTemporaria } from "../services/arquivosService";
import { colors, fonts, radius } from "../../../shared/theme";

/**
 * Logo do estúdio (bucket privado, URL assinada) ou a inicial do nome.
 * `versao` muda depois de trocar o logo, para buscar de novo.
 */
export function LogoEstudio({
  estudioId,
  nome,
  tamanho = 36,
  versao,
}: {
  estudioId: string;
  nome: string | null;
  tamanho?: number;
  versao?: unknown;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    logoDoEstudio(estudioId)
      .then((caminho) =>
        caminho ? urlTemporaria("fotos", caminho, 3600) : null,
      )
      .then(
        (u) => ativo && setUrl(u ? `${u}&v=${Date.now()}` : null),
        () => ativo && setUrl(null),
      );
    return () => {
      ativo = false;
    };
  }, [estudioId, versao]);

  const caixa = { width: tamanho, height: tamanho, borderRadius: radius.md };
  if (url) {
    return (
      <Image
        source={{ uri: url }}
        accessibilityLabel={`Logo de ${nome ?? "estúdio"}`}
        resizeMode="cover"
        style={[caixa, { backgroundColor: colors.surface2 }]}
      />
    );
  }
  return (
    <View
      style={[
        caixa,
        {
          backgroundColor: colors.primarySubtle,
          borderWidth: 1,
          borderColor: colors.primaryBorder,
          alignItems: "center",
          justifyContent: "center",
        },
      ]}
    >
      <Text
        style={{
          color: colors.primary,
          fontFamily: fonts.bold,
          fontSize: tamanho * 0.42,
        }}
      >
        {(nome ?? "?").trim()[0]?.toUpperCase()}
      </Text>
    </View>
  );
}
