# Tatunix Pro (app)

Sistema de gestão para estúdios de tatuagem com vários tatuadores, recriado em **Expo (React Native) + Supabase + TypeScript** para rodar na web e no Android. Projeto do Startup Challenge UMC 2026 — time: Celio, Otavio e Willian.

A versão anterior (Spring Boot + MySQL + React) continua no repositório `tatunix-pro` e serve de referência. O que existe lá e como foi trazido para cá está em [docs/mapeamento-features.md](docs/mapeamento-features.md).

## Perfis

- **SUPER_ADMIN**: dono da plataforma (estúdios, planos e licenças).
- **ADMIN**: dono do estúdio (tudo do próprio estúdio; decide orçamentos).
- **TATUADOR**: própria agenda, próprios ganhos, envia orçamentos.

Todos entram com senha; quem ativar a verificação em duas etapas (MFA) em Configurações também digita o código do aplicativo autenticador.

## Rodar

Requisitos: Node 22+ e pnpm 10 (ver `.mise.toml`).

```bash
pnpm install
```

```bash
cp .env.example .env
```

Preencha no `.env` a URL e a chave **publishable/anon** do projeto Supabase (nunca a `service_role`).

```bash
pnpm dev
```

Android: `pnpm android` (Expo Go ou dev client).

## Banco (Supabase)

- `supabase/migrations/`: schema, RLS, segurança, fluxos e Storage. Aplique em ordem (Supabase CLI `supabase db push` ou SQL Editor).
- `supabase/functions/contas/`: Edge Function de gestão de contas (`supabase functions deploy contas`). Usa a `service_role` que o Supabase injeta no servidor; nada vai para o app.
- `supabase/tests/rls_e_fluxos.sql`: testes de permissão e de regras; não grava nada.
- `scripts/criar-contas-teste.mjs`: gera o estúdio de demonstração e três contas de teste. As senhas ficam em `supabase/.contas-teste.local.md` (ignorado pelo Git).

## Estrutura

Segue o padrão do SOS Estudante (ver [AGENTS.md](AGENTS.md)):

| Pasta | Conteúdo |
|---|---|
| `src/domain` | modelos e regras puras |
| `src/services` | acesso ao Supabase (auth, painel) |
| `src/store` | estado da aplicação (`useApp`) |
| `src/screens` | telas |
| `src/components/ui` | componentes visuais |
| `src/theme` | cores e medidas |
| `src/lib` | cliente Supabase e armazenamento seguro da sessão |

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

## Documentação

Índice completo em [docs/README.md](docs/README.md):

- [Guia de manutenção](docs/guia-manutencao.md) — comece por aqui
- [Arquitetura](docs/arquitetura.md)
- [API (tabelas, funções, Edge Function, Storage)](docs/api.md)
- [Telas por perfil](docs/telas.md)
- [Desenvolvimento (web, Expo Go, contas de teste, testes)](docs/desenvolvimento.md)
- [Publicação (web e Android)](docs/deploy.md)
- [Backups](docs/backups.md)
- [Mapeamento da versão Java](docs/mapeamento-features.md)
- [Plano das etapas](docs/plano.md)
- [Auditoria de segurança](docs/auditoria-seguranca.md)
- [Segurança](SECURITY.md)

O visual segue a versão web (Java): preto e dourado, fonte Inter, papéis de parede de tatuagem e barra lateral com o grupo "Gestão".

## Licença

Todos os direitos reservados. Ver [LICENSE](LICENSE).
