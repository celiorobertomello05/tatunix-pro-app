# Tatunix Pro (app) — instruções para agentes

## Stack
- Expo SDK 58, React Native 0.88, React 19 e TypeScript estrito; web e Android.
- Supabase é o backend (Auth, Postgres com RLS, Storage, Edge Functions).
- Não é React web/Vite: nada de DOM, CSS web, `localStorage` ou dependências de navegador.
- Textos, comentários e documentação em português.

## Estrutura (por funcionalidade, camadas dentro de cada uma)
- `src/app/`: composição. `TatunixApp`, `AreaLogada`, rotas do menu (`navegacao.ts`) e a moldura (barra superior e barra inferior de navegação). Só aqui todas as funcionalidades se conhecem.
- `src/features/<funcionalidade>/`: `acesso`, `agenda`, `clientes`, `orcamentos`, `financeiro`, `painel`, `cadastros`, `apoio`, `notificacoes`, `configuracoes`, `arquivos`. Dentro de cada uma:
  - `domain/` (`.ts`): regras puras; não importa React, Supabase nem Expo. Testado direto no Node (`tests/`).
  - `services/` (`.ts`): acesso ao Supabase. Telas e componentes nunca chamam o Supabase direto.
  - `screens/` (`.tsx`): uma tela por arquivo, com só o que é dela.
  - `components/` (`.tsx`): formulários, fichas e blocos da funcionalidade (mais de ~40 linhas sai da tela).
- `src/shared/`: o que não pertence a nenhuma funcionalidade. `ui/` (componentes e ícones), `theme/` (tokens preto e dourado), `hooks/` (`useLarguraTela`, `useMensagens`), `lib/` (cliente Supabase e sessão segura), `config/`, `utils/`, `domain/` (`models.ts` e `datas.ts`).
- `supabase/migrations/`: schema, RLS e funções. Nunca edite uma migration já aplicada: crie outra.

### Regras de dependência (conferir com `rg` antes do PR)
- `shared` não importa `features` nem `app`; `features` não importam `app`.
- Entre funcionalidades: pode importar o `domain/` (puro) de outra e a sessão (`acesso/store/AppStore`). Serviços e componentes de outra só nestes casos conhecidos: `painel` agrega `financeiro` e `cadastros`; `agenda` busca clientes e `clientes` mostra o histórico de sessões; `configuracoes` usa `cadastros` e `arquivos`; telas usam `arquivos/components` (`Anexos`, `Avatar`). Ninguém importa `painel`.
- Layout responsivo só por `useLarguraTela` (compacto < 600px, largo ≥ 900px) e tokens de `shared/theme`; toque mínimo de 44px no celular (`ALVO_TOQUE`).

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
