import { useEffect, useRef } from "react";
import { View } from "react-native";
import { env } from "../../../shared/config/env";

/**
 * CAPTCHA invisível/gerenciado do Cloudflare Turnstile — versão web.
 * Só aparece quando EXPO_PUBLIC_TURNSTILE_SITE_KEY está definida (chave PÚBLICA do site).
 * A chave secreta fica só no painel do Supabase (Auth → Attack Protection), nunca no app.
 */
interface Turnstile {
  render: (el: HTMLElement, opcoes: Record<string, unknown>) => string;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function carregarScript(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((ok, falha) => {
    const existente = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    const s = existente ?? document.createElement("script");
    s.addEventListener("load", () => (window.turnstile ? ok(window.turnstile) : falha(new Error("Turnstile indisponível"))));
    s.addEventListener("error", () => falha(new Error("Turnstile indisponível")));
    if (!existente) {
      s.src = SCRIPT;
      s.async = true;
      document.head.appendChild(s);
    }
  });
}

export function captchaAtivo() {
  return Boolean(env.turnstileSiteKey);
}

export function Captcha({ aoMudarToken }: { aoMudarToken: (token: string | null) => void }) {
  // No react-native-web a View vira uma <div>; o Turnstile desenha dentro dela.
  const caixa = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!env.turnstileSiteKey) return;
    let widget: string | null = null;
    let ativo = true;
    carregarScript().then(
      (t) => {
        const el = caixa.current;
        if (!ativo || !el) return;
        widget = t.render(el, {
          sitekey: env.turnstileSiteKey,
          theme: "dark",
          language: "pt-br",
          callback: (token: string) => aoMudarToken(token),
          "expired-callback": () => aoMudarToken(null),
          "error-callback": () => aoMudarToken(null),
        });
      },
      () => aoMudarToken(null),
    );
    return () => {
      ativo = false;
      if (widget && window.turnstile) window.turnstile.remove(widget);
    };
  }, [aoMudarToken]);

  if (!env.turnstileSiteKey) return null;
  return (
    <View
      ref={(el) => {
        caixa.current = el as unknown as HTMLElement | null;
      }}
      style={{ minHeight: 65, alignItems: "center" }}
    />
  );
}
