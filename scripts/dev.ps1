# Roda o Tatunix Pro (web + Expo Go) usando SEMPRE o .env deste projeto.
#
# Por quê: o Expo dá preferência às variáveis já definidas no Windows. Se o seu usuário
# tiver EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY de outro projeto (ex.: SOS Estudante),
# o app conectaria no Supabase errado. Aqui elas são removidas só para este processo;
# as variáveis do Windows não são alteradas.
#
# Uso (PowerShell, na pasta do projeto):  & .\scripts\dev.ps1            (porta 8081)
#                                         & .\scripts\dev.ps1 -Porta 8090

param([int]$Porta = 8081)

foreach ($nome in "EXPO_PUBLIC_SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_ANON_KEY", "EXPO_PUBLIC_TURNSTILE_SITE_KEY", "EXPO_PUBLIC_TURNSTILE_BASE_URL") {
    Remove-Item -Path "Env:$nome" -ErrorAction SilentlyContinue
}

npx expo start --clear --port $Porta
