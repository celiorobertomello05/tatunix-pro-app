import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { urlTemporaria } from "../services/arquivosService";
import { colors } from "../../../shared/theme";

/** Foto do usuário (bucket privado, URL assinada) ou as iniciais. */
export function Avatar({ nome, fotoPath, tamanho = 40 }: { nome: string | null; fotoPath: string | null; tamanho?: number }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!fotoPath) return;
    let ativo = true;
    urlTemporaria("fotos", fotoPath, 3600).then(
      (u) => ativo && setUrl(`${u}&v=${Date.now()}`),
      () => ativo && setUrl(null),
    );
    return () => {
      ativo = false;
    };
  }, [fotoPath]);

  const iniciais = (nome ?? "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  if (fotoPath && url) {
    return (
      <Image
        source={{ uri: url }}
        accessibilityLabel={`Foto de ${nome ?? "usuário"}`}
        style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: colors.surface2 }}
      />
    );
  }
  return (
    <View
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2,
        backgroundColor: colors.primarySubtle,
        borderWidth: 1,
        borderColor: colors.primaryBorder,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: colors.primary, fontWeight: "800", fontSize: tamanho * 0.38 }}>{iniciais}</Text>
    </View>
  );
}
