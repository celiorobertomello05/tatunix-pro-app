# Guia de manutenção — Tatunix Pro (app Expo + Supabase)

Para quem vai entender, corrigir ou evoluir o código: Celio, Otavio, Willian ou quem vier depois.

Leia na ordem:
1. "Mapa em 5 minutos";
2. "O caminho de uma ação";
3. a receita da tarefa que você vai fazer.

---

## 1. Mapa em 5 minutos

```
App (Expo, TypeScript)                       Supabase (projeto "tatunix-pro", São Paulo)
──────────────────────                       ────────────────────────────────────────────
App.tsx            fontes + raiz             Auth ........ login, senha, MFA (TOTP)
src/application    TatunixApp (etapas),       Postgres .... tabelas + RLS + funções (RPC)
                   AreaLogada (moldura)        Edge Fn ..... "contas" (única com service_role)
src/screens        uma pasta por área         Storage ..... "anexos" e "fotos" (privados)
src/components     ui, moldura, ícones…        Realtime .... notificações
src/services  ───► supabase-js ────────────►  Vault ....... chave do CPF/RG
src/domain         regras puras (testadas)    pg_cron ..... alertas a cada 15 min
src/store          sessão (useApp)
src/hooks          useMensagens
src/theme          cores, fontes, medidas
```

**Regra de ouro:** quem decide **o que** cada pessoa pode ver ou fazer é o **banco** (RLS e funções). O app só mostra. Se uma regra de permissão existir só no app, ela está errada.

### Perfis
| Perfil | Pode | Não pode |
|---|---|---|
| SUPER_ADMIN | estúdios, planos, licenças, reset de senha/MFA de admins, log e alertas | ver clientes e agendas dos estúdios |
| ADMIN | tudo do próprio estúdio; decidir orçamentos; gerenciar tatuadores | outro estúdio; mudar o próprio plano |
| TATUADOR | própria agenda, clientes do estúdio, enviar orçamentos, próprios ganhos | caixa, estoque, relatórios; alterar sessão concluída |

O código do autenticador (sessão `aal2`) só é pedido de quem ativou a verificação em duas etapas em Configurações.

---

## 2. O caminho de uma ação (exemplo: o dono aprova um orçamento)

1. **Tela:** `src/screens/orcamentos/OrcamentosScreen.tsx`. O botão "Aprovar" chama `executar(() => orcamentos.aprovarOrcamento(id), "Orçamento aprovado…")`.
2. **Hook:** `src/hooks/useMensagens.ts` limpa as mensagens, executa e mostra o aviso (ou o erro amigável), depois recarrega a lista.
3. **Serviço:** `src/services/orcamentosService.ts` chama `supabase.rpc("orcamento_aprovar", { p_id })`.
4. **Banco:** a função `public.orcamento_aprovar`, em `supabase/migrations/…_fluxos.sql`:
   - confere se quem chama é ADMIN do estúdio do orçamento (`private.eh_admin_do`) e se o status é PENDENTE;
   - grava o novo status;
   - cria a notificação para o tatuador.
5. **Erro de regra:** a função faz `raise exception 'REGRA: …'`. O app mostra só o texto depois de `REGRA:` (`src/utils/errors.ts`).
6. **Tempo real:** a nova linha em `notificacao` chega ao tatuador pelo Realtime (`notificacoesService.aoMudarNotificacoes`) e o sino atualiza.

Todas as ações seguem esse desenho: **tela → hook → serviço → banco (RLS/RPC) → mensagem**.

---

## 3. Receitas

### 3.1 Nova tela (somente leitura)
1. Tipo/regra pura em `src/domain/` (se houver), com teste em `tests/*.test.mts`.
2. Função de leitura no serviço certo de `src/services/`. Use `select` com colunas explícitas, nunca `*`.
3. Tela em `src/screens/<área>/`:
   - título com `<Txt variante="pagina">`;
   - componentes de `src/components/ui`;
   - padrão de carga: `buscar` (useCallback, altera o estado só na resposta) + `useEffect(buscar, [buscar])`.
4. Rota em `src/domain/navegacao.ts` (tipo `Rota`, `NOME_ROTA`, seção do perfil), ícone em `moldura/BarraLateral.tsx` (`ICONE_ROTA`) e o `case` em `application/AreaLogada.tsx`. Atualize o teste de menu.

### 3.2 Nova ação que grava dados
- **Sem regra especial** (ex.: editar item de estoque): `update` direto na tabela. O RLS e os grants por coluna já protegem.
- **Com regra** (status, dinheiro, documentos): crie uma **RPC** numa migration nova:
  - `security definer` + `set search_path = ''`;
  - confira perfil, estúdio e dono no começo (`private.eh_admin_do`, `private.tatuador_atual`…);
  - mensagens de regra com `raise exception 'REGRA: …'`;
  - `revoke all … from public, anon` + `grant execute … to authenticated`.
- No app, chame pela tela com `executar(...)` do `useMensagens`.

### 3.3 Nova tabela
Checklist (todos obrigatórios):
- [ ] `estudio_id uuid not null` + trigger `private.fixar_estudio_id()` (o app nunca escolhe o estúdio).
- [ ] `alter table … enable row level security;`
- [ ] `revoke all … from anon, authenticated;` e depois `grant` **por coluna** só do necessário.
- [ ] Policies com `private.eh_admin_do(estudio_id)` / `private.eh_do_estudio(estudio_id)`; use `(select auth.uid())` quando precisar do usuário.
- [ ] Índice em cada chave estrangeira.
- [ ] Trigger `private.trigger_auditoria()` se a tabela for sensível.
- [ ] Casos de teste em `supabase/tests/`: outro estúdio não vê; perfil errado é recusado; sem MFA não vê.
- [ ] Rodar Advisors (Security e Performance) depois de aplicar.

### 3.4 Mudança no banco
- **Nunca** edite uma migration já aplicada. Crie `supabase/migrations/AAAAMMDDHHMMSS_nome.sql`.
- Aplique pelo Supabase CLI (`supabase db push`) ou pelo SQL Editor, e rode os testes de `supabase/tests/`.

### 3.5 Edge Function `contas`
- Só para o que exige `service_role` (Auth admin: criar conta, senha, MFA, sessões).
- Quem chama é sempre identificado por `meu_acesso` com o token dele. Nunca confie em perfil ou estúdio vindos do corpo da requisição.
- Publicar: `supabase functions deploy contas`.

---

## 4. Convenções de código

- **TypeScript estrito**, sem `any`.
- **Português** em nomes, textos e comentários.
- **Telas não chamam o Supabase:** usam `services/`.
- **Regras puras em `src/domain`**, sem React nem Supabase, com teste.
- **Estilo:**
  - cores, fontes e medidas só de `src/theme`;
  - componentes de `src/components/ui`;
  - `StyleSheet.create` no fim do arquivo quando o estilo se repete;
  - estilo inline só para ajustes pontuais.
- **Fontes Inter:** use `fonts.semibold` e similares, não `fontWeight` (no Android cada peso é uma família).
- **Responsivo:**
  - `useWindowDimensions`;
  - barra lateral a partir de `BREAKPOINT_SIDEBAR` (900px);
  - tabelas escondem colunas secundárias abaixo de 700px;
  - linhas com `flexWrap: "wrap"`.
- **Mensagens ao usuário:** sempre por `mensagemAmigavel`; nunca mostrar `error.message` cru.
- **Arquivos pequenos:** uma tela por arquivo; extraia componente quando ele tiver dois usos reais.
- **Lint sem avisos** (`pnpm run lint`). A regra `react-hooks/set-state-in-effect` é a razão do padrão `buscar`/`carregar`.

---

## 5. Segurança (o que não pode quebrar)

- O app só tem a URL e a chave **publishable**. `service_role`, senhas e o secret do Google ficam só no Supabase ou na Edge Function.
- `.env` nunca vai para o Git (está no `.gitignore`); o modelo é o `.env.example`.
- Não enfraqueça `private.acesso_liberado()`: é ela que corta acesso de conta desativada, licença vencida ou sem MFA.
- CPF/RG só pelas RPCs de documentos (cifram e registram a leitura).
- Sessão na web só em memória; no Android, no Keystore. **Nunca** `localStorage`.
- Relatório da última auditoria: [auditoria-seguranca.md](auditoria-seguranca.md).

---

## 6. Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| Login diz "Sem conexão" e o console mostra outro endereço `*.supabase.co` | variáveis `EXPO_PUBLIC_SUPABASE_*` de outro projeto no Windows passam por cima do `.env` | rodar com `scripts/dev.ps1` ([desenvolvimento.md](desenvolvimento.md)) |
| "E-mail ou senha incorretos" com a conta de teste | o navegador preencheu uma senha salva | copiar a senha de `supabase/.contas-teste.local.md` |
| Tela vazia, sem erro | RLS escondeu os dados: sessão sem MFA (`aal1`), conta sem perfil ou de outro estúdio | conferir `meu_acesso()`; testar a policy no SQL Editor simulando o usuário (ver `supabase/tests/`) |
| Recarreguei a página e saí | proposital na web (sessão só em memória) | entrar de novo |
| "Já existe um agendamento nesse horário" | constraint `agendamento_sem_conflito` | escolher outro horário |
| Tatuador não consegue alterar uma sessão | sessão concluída é travada (AU-01) | o dono do estúdio altera |
| Perdeu o celular do autenticador | — | o ADMIN reseta o do tatuador (Profissional); o SUPER_ADMIN, o do admin (Estúdios) |

---

## 7. Comandos do dia a dia

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\dev.ps1 -Porta 8090
```

```bash
pnpm run typecheck
```

```bash
pnpm run lint
```

```bash
pnpm test
```

```bash
pnpm run export:android
```

Testes do banco: cada arquivo de `supabase/tests/` no SQL Editor (não grava nada).

## 8. Onde está cada coisa

| Quero… | Arquivo |
|---|---|
| mudar cor, fonte ou espaçamento | `src/theme/index.ts` |
| mudar o menu | `src/domain/navegacao.ts` + `components/moldura/BarraLateral.tsx` |
| mudar as telas de login/MFA | `src/screens/auth/` (`CartaoAcesso.tsx` é a moldura) |
| mudar uma regra de permissão | `supabase/migrations/` (migration nova) + `supabase/tests/` |
| mudar o fluxo de orçamento | `…_fluxos.sql` (RPCs `orcamento_*`) + `src/domain/orcamento.ts` |
| mudar comissão/financeiro | `…_fluxos.sql` (`financeiro_resumo`) e `…_financeiro_relatorios.sql` |
| mexer em criação de contas | `supabase/functions/contas/index.ts` |
| entender o que veio da versão Java | `docs/mapeamento-features.md` |
