import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Tatunix Pro",
  slug: "tatunix-pro",
  version: "0.1.0",
  scheme: "tatunixpro",
  orientation: "default",
  userInterfaceStyle: "dark",
  backgroundColor: "#09090B",
  assetBundlePatterns: ["**/*"],
  plugins: [
    "expo-secure-store",
    [
      "expo-image-picker",
      {
        photosPermission: "O Tatunix Pro usa suas fotos para anexar referências, resultados e a foto do perfil.",
        cameraPermission: "O Tatunix Pro usa a câmera para fotografar referências, resultados e documentos.",
        microphonePermission: false,
      },
    ],
  ],
  android: {
    package: "br.com.tatunix.app",
    // Sem backup automático: a sessão no Keystore não deve ir para a nuvem do Google.
    allowBackup: false,
    blockedPermissions: ["android.permission.RECORD_AUDIO"],
  },
  web: {
    bundler: "metro",
    output: "single",
  },
};

export default config;
