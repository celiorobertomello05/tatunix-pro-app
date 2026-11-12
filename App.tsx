import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Carregando } from "./src/components/ui";
import TatunixApp from "./src/application/TatunixApp";

export default function App() {
  // Mesma fonte da versão web (Inter). Se falhar, segue com a fonte do sistema.
  const [carregou, erro] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {carregou || erro ? <TatunixApp /> : <Carregando />}
    </SafeAreaProvider>
  );
}
