# Desenvolvimento

## Requisitos

- Node 22 ou mais novo e pnpm 10 (versões em `.mise.toml`).
- Para Android: o app **Expo Go** no celular, na mesma rede Wi-Fi do computador. Para builds próprios, a conta Expo/EAS.

## Primeira vez

```bash
pnpm install
```

```bash
cp .env.example .env
```

No `.env`, preencha só a **URL** e a chave **publishable/anon** do Supabase (Project Settings → API). Nunca coloque a `service_role` nem senhas nesse arquivo.

## Rodar

No Windows, use o script, que garante que o app leia o `.env` **deste** projeto:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\dev.ps1 -Porta 8090
```

Nos outros sistemas, ou se não houver variáveis do Supabase definidas no sistema:

```bash
npx expo start
```

**Atenção:** o Expo dá preferência às variáveis já definidas no sistema em vez do `.env`. Se o seu usuário do Windows tiver `EXPO_PUBLIC_SUPABASE_URL` ou `EXPO_PUBLIC_SUPABASE_ANON_KEY` de outro projeto (por exemplo, o SOS Estudante), o login falha com "Sem conexão": o app tenta outro Supabase. O script remove essas variáveis só para o processo do Tatunix. Para resolver de vez, apague-as em Configurações do Windows → Variáveis de ambiente, ou use `.env` em cada projeto. Para conferir, a primeira linha do terminal deve dizer `env: export EXPO_PUBLIC_SUPABASE_ANON_KEY EXPO_PUBLIC_SUPABASE_URL …`.

- **Web:** abra o endereço "Web" que o terminal mostra (ex.: http://localhost:8081) ou aperte `w`.
- **Celular (Expo Go):** escaneie o QR code com o Expo Go (Android) ou com a câmera (iPhone). Se o celular não conectar:
  - confira se os dois aparelhos estão na mesma rede;
  - libere a porta no firewall do Windows;
  - ou rode `npx expo start --tunnel`.

Na web, a sessão fica só na memória: recarregar a página pede login de novo. Isso é intencional (sem token no `localStorage`). No celular, a sessão fica guardada no Keystore.

## Contas de demonstração

O script `scripts/criar-contas-teste.mjs` gera o estúdio "Black Gold Tattoo (demo)", com dados fictícios, e três contas:
- `superadmin@demo.tatunix.example`
- `admin@demo.tatunix.example`
- `tatuador@demo.tatunix.example`

As **senhas** são aleatórias e ficam só em `supabase/.contas-teste.local.md`, que é ignorado pelo Git; o banco recebe apenas o hash. Todas as contas pedem o cadastro de um aplicativo autenticador (Google Authenticator, Microsoft Authenticator…) no primeiro login.

## Verificações

```bash
pnpm run typecheck
```

```bash
pnpm run lint
```

```bash
pnpm test
```

Testes do banco: cole cada arquivo de `supabase/tests/` no SQL Editor do Supabase. Eles rodam numa transação desfeita, sem gravar nada, e o resultado esperado é `ok = total` (ou `ok = true` em todas as linhas).

## Banco e funções

- **Mudança de banco:** crie uma migration nova em `supabase/migrations/` com data e hora no nome. Nunca edite uma migration já aplicada. Aplique com o Supabase CLI ou pelo SQL Editor.
- **Edge Function:** depois de alterar `supabase/functions/contas/`, publique com `supabase functions deploy contas`.
- **Regras de negócio:** ficam no servidor (RPC/trigger com `REGRA: …`); no app só há validação para ajudar o usuário. Regras puras do app ficam no `domain/` de cada funcionalidade (ou em `src/shared/domain`) e ganham teste em `tests/`.

## Convenções

- Textos, comentários e documentação em português.
- Cores, fontes e medidas só de `src/shared/theme`; componentes de `src/shared/ui`.
- Telas usam o `services/` da funcionalidade, nunca o Supabase direto.
- Nada de dados pessoais reais no repositório.
- Mais regras para quem mexe no código: [../AGENTS.md](../AGENTS.md).
