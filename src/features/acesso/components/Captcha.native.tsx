import { View } from "react-native";
import { WebView } from "react-native-webview";
import { env } from "../../../shared/config/env";

/**
 * CAPTCHA do Cloudflare Turnstile — versão Android/iOS, numa WebView.
 * O Turnstile só funciona em domínios cadastrados no painel da Cloudflare: a página é
 * carregada com EXPO_PUBLIC_TURNSTILE_BASE_URL (ex.: https://app.seudominio.com.br),
 * que precisa estar na lista de "hostnames" do widget.
 */
export function captchaAtivo() {
  return Boolean(env.turnstileSiteKey);
}

function pagina(siteKey: string) {
  const chave = JSON.stringify(siteKey);
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer onload="iniciar()"></script>
<style>html,body{margin:0;background:#09090B;display:flex;justify-content:center}</style></head>
<body><div id="c"></div><script>
function enviar(t){window.ReactNativeWebView.postMessage(t||"")}
function iniciar(){turnstile.render("#c",{sitekey:${chave},theme:"dark",language:"pt-br",
callback:enviar,"expired-callback":function(){enviar("")},"error-callback":function(){enviar("")}})}
</script></body></html>`;
}

/** A WebView só carrega a própria página e o Turnstile; qualquer outro endereço é barrado. */
const ORIGEM_TURNSTILE = "https://challenges.cloudflare.com/";

function carregamentoPermitido(url: string): boolean {
  return url === "about:blank" || url.startsWith(ORIGEM_TURNSTILE) || url.startsWith(env.turnstileBaseUrl);
}

export function Captcha({ aoMudarToken }: { aoMudarToken: (token: string | null) => void }) {
  if (!env.turnstileSiteKey) return null;
  return (
    <View style={{ height: 70 }}>
      <WebView
        originWhitelist={["https://*"]}
        source={{ html: pagina(env.turnstileSiteKey), baseUrl: env.turnstileBaseUrl }}
        onShouldStartLoadWithRequest={(r) => carregamentoPermitido(r.url)}
        setSupportMultipleWindows={false}
        onMessage={(e) => aoMudarToken(e.nativeEvent.data || null)}
        javaScriptEnabled
        style={{ backgroundColor: "transparent" }}
      />
    </View>
  );
}
