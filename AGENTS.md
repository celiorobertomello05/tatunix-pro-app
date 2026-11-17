# Tatunix Pro (app) — instruções para agentes

## Stack
- Expo SDK 58, React Native 0.88, React 19 e TypeScript estrito; web e Android.
- Supabase é o backend (Auth, Postgres com RLS, Storage, Edge Functions).
- Não é React web/Vite: nada de DOM, CSS web, `localStorage` ou dependências de navegador.
- Textos, comentários e documentação em português.

## Estrutura
- `src/domain/`: modelos e regras puras; não importa React, Supabase ou Expo.
- `src/services/`: acesso ao Supabase. Telas nunca chamam o Supabase direto.
- `src/store/`: estado e orquestração (`useApp`).
- `src/screens/`: telas; componentes visuais em `src/components/`.
- `src/theme/`: tokens visuais (preto e dourado da marca).
- `src/lib/`: cliente Supabase e armazenamento seguro da sessão.
- `supabase/migrations/`: schema, RLS e funções. Nunca edite uma migration já aplicada: crie outra.

## Segurança obrigatória
- Nunca expor, registrar ou versionar `service_role`, senhas ou valores do `.env`.
- O app usa só a URL e a chave publishable/anon.
- Toda tabela tem RLS e grants mínimos; estúdio, perfil e dono vêm do usuário logado, nunca do app.
- MFA (TOTP) é opcional: cada conta ativa em Configurações; quem tem fator confirmado precisa da sessão `aal2`. Não enfraqueça `private.acesso_liberado()`.
- CPF/RG só cifrados (RPCs de documentos). Nada de dados pessoais reais no repositório.
- Regras de negócio no servidor (RPC/trigger) com mensagem `REGRA: …`; o app só valida para a experiência do usuário.

## Processo
1. Leia o [mapeamento](docs/mapeamento-features.md) da funcionalidade antes de implementar.
2. Faça a menor mudança coerente com a estrutura.
3. Rode `pnpm run typecheck`, `pnpm run lint` e `pnpm test`; em mudanças de banco, rode `supabase/tests/rls_e_fluxos.sql` e acrescente casos.
4. Não faça commit nem push sem o pedido do autor.
