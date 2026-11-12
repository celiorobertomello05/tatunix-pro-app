# Publicação

## Web

```bash
pnpm run export:web
```

O comando gera a pasta `dist/`, um site estático. Ela pode ser publicada em qualquer hospedagem estática (Vercel, Netlify, Cloudflare Pages, GitHub Pages).

1. Configure na hospedagem as variáveis `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`, e as do CAPTCHA, se usar. Elas são embutidas no build e são públicas.
2. Supabase → Authentication → URL Configuration: adicione o domínio do site.
3. CAPTCHA: inclua o domínio na lista de hostnames do widget Turnstile.
4. Restrinja a CORS da Edge Function `contas` ao domínio do site (hoje aceita qualquer origem; o acesso depende do token).

## Android

Builds pelo EAS (`eas.json`):

```bash
npx eas-cli login
```

```bash
npx eas-cli init
```

```bash
npx eas-cli build --platform android --profile preview
```

| Perfil | Resultado |
|---|---|
| `development` | dev client para testes com recarga |
| `preview` | APK para instalar direto no celular |
| `production` | AAB para a Play Store |

As variáveis `EXPO_PUBLIC_*` do build vêm do EAS:

```bash
npx eas-cli env:create
```

Nunca coloque a `service_role` nessas variáveis.

## Banco

1. Aplique as migrations em ordem (Supabase CLI: `supabase db push`).
2. Publique a Edge Function `contas`.
3. Confira no painel do Auth:
   - cadastro aberto desligado;
   - senha mínima de 10 caracteres;
   - TOTP ligado;
   - CAPTCHA, se usar.
4. Configure os backups ([backups.md](backups.md)).
5. Crie o primeiro SUPER_ADMIN pelo SQL Editor, com uma senha forte que você digita só lá. Os demais usuários nascem pelo app.

## Antes de publicar

- [ ] `pnpm run typecheck`, `pnpm run lint`, `pnpm test` e os testes de `supabase/tests/`.
- [ ] Verificador de segurança do Supabase (Advisors) sem itens novos além dos aceitos em `SECURITY.md`.
- [ ] Contas de demonstração removidas do projeto de produção.
- [ ] Política de privacidade com os campos entre colchetes preenchidos.
