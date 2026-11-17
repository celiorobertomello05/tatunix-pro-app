import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { etapaDoAcesso } from "../domain/acesso";
import type { Etapa, MeuAcesso } from "../../../shared/domain/models";
import * as auth from "../services/authService";

interface AppApi {
  etapa: Etapa;
  acesso: MeuAcesso | null;
  /** Relê o acesso no servidor (após login, MFA ou mudança de sessão). */
  recarregar: () => Promise<void>;
  entrar: (email: string, senha: string, captchaToken?: string | null) => Promise<void>;
  entrarComGoogle: () => Promise<void>;
  sair: () => Promise<void>;
}

const AppContext = createContext<AppApi | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [acesso, setAcesso] = useState<MeuAcesso | null>(null);
  const [carregando, setCarregando] = useState(true);

  const recarregar = useCallback(async () => {
    try {
      setAcesso((await auth.haSessao()) ? await auth.carregarAcesso() : null);
    } catch {
      // Sem acesso legível (sessão expirada, rede): volta para o login.
      setAcesso(null);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    // Leitura inicial assíncrona: o estado só muda quando a resposta chega.
    auth.haSessao().then(
      async (temSessao) => {
        try {
          setAcesso(temSessao ? await auth.carregarAcesso() : null);
        } catch {
          setAcesso(null);
        } finally {
          setCarregando(false);
        }
      },
      () => setCarregando(false),
    );
    return auth.aoMudarSessao(() => void recarregar());
  }, [recarregar]);

  const entrar = useCallback(
    async (email: string, senha: string, captchaToken?: string | null) => {
      await auth.entrar(email, senha, captchaToken);
      await recarregar();
    },
    [recarregar],
  );

  const entrarComGoogle = useCallback(async () => {
    if (await auth.entrarComGoogle()) await recarregar();
  }, [recarregar]);

  const sair = useCallback(async () => {
    await auth.sair();
    setAcesso(null);
  }, []);

  const value = useMemo<AppApi>(
    () => ({ etapa: carregando ? "carregando" : etapaDoAcesso(acesso), acesso, recarregar, entrar, entrarComGoogle, sair }),
    [carregando, acesso, recarregar, entrar, entrarComGoogle, sair],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const app = useContext(AppContext);
  if (!app) throw new Error("useApp precisa estar dentro de AppProvider");
  return app;
}
