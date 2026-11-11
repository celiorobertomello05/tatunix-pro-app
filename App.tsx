import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import TatunixApp from "./src/application/TatunixApp";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <TatunixApp />
    </SafeAreaProvider>
  );
}
