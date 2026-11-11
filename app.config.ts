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
  plugins: ["expo-secure-store"],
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
