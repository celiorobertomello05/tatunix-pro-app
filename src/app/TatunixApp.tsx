import { Carregando } from "../shared/ui";
import BloqueadoScreen from "../features/acesso/screens/BloqueadoScreen";
import LoginScreen from "../features/acesso/screens/LoginScreen";
import MfaScreen from "../features/acesso/screens/MfaScreen";
import { AppProvider, useApp } from "../features/acesso/store/AppStore";
import AreaLogada from "./AreaLogada";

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
      return <AreaLogada />;
  }
}

export default function TatunixApp() {
  return (
    <AppProvider>
      <Raiz />
    </AppProvider>
  );
}
