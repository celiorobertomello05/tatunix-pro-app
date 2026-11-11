import { Carregando } from "../components/ui";
import BloqueadoScreen from "../screens/auth/BloqueadoScreen";
import LoginScreen from "../screens/auth/LoginScreen";
import MfaScreen from "../screens/auth/MfaScreen";
import PainelScreen from "../screens/painel/PainelScreen";
import { AppProvider, useApp } from "../store/AppStore";

/** Escolhe a tela pela etapa de acesso decidida no servidor (login → MFA → painel). */
function Raiz() {
  const { etapa } = useApp();
  switch (etapa) {
    case "carregando":
      return <Carregando />;
    case "login":
      return <LoginScreen />;
    case "mfa":
      return <MfaScreen />;
    case "bloqueado":
      return <BloqueadoScreen />;
    case "painel":
      return <PainelScreen />;
  }
}

export default function TatunixApp() {
  return (
    <AppProvider>
      <Raiz />
    </AppProvider>
  );
}
