# Segurança

Versão Expo + Supabase do Tatunix Pro. As pendências da auditoria da versão Java (`docs/auditoria-saas.md` no repositório `tatunix-pro`) entram aqui desde o início.

## Controles

| Área | Controle | Onde |
|---|---|---|
| Segredos | App só tem `EXPO_PUBLIC_SUPABASE_URL` e a chave publishable/anon. `service_role` só em Edge Functions. `.env` ignorado, `.env.example` versionado | `.gitignore`, `src/shared/config/env.ts` |
| Sessão | Android: Keystore (`expo-secure-store`). Web: só em memória, **nunca em `localStorage`** (recarregar a página pede login) | `src/shared/lib/secureStorage.ts` |
| MFA | TOTP opcional (cada conta ativa em Configurações); quem ativou só recebe dados com sessão `aal2`, quem não ativou entra com a senha. Celular perdido: o SUPER_ADMIN reseta o do admin, e o ADMIN o do tatuador | `private.mfa_ok()`, `MfaScreen`, `resetar_mfa` |
| Isolamento entre estúdios | RLS em todas as tabelas; `estudio_id` fixado por trigger a partir do usuário logado | migrations 1 e 2 |
| Permissão por perfil e por dono | policies (ADMIN × TATUADOR × dono do registro) e RPCs que conferem perfil e status | migrations 2 e 4 |
| Desprovisionamento imediato | usuário desativado, estúdio inativo ou licença vencida: todas as policies falham na hora | `private.acesso_liberado()` |
| Mass assignment | `grant` por coluna; status de orçamento só por RPC; triggers protegem plano/licença e perfil | migrations 1 e 2 |
| Dados pessoais | CPF e RG cifrados (`pgp_sym_encrypt`, AES-256), chave gerada no banco e guardada no Vault; busca por HMAC; leitura registrada no log | migration 3 |
| Log de auditoria | triggers em estúdio, perfil, tatuador, cliente, orçamento, caixa e avaliação; guarda só nomes de campos, não valores | `public.log_auditoria` |
| Arquivos | buckets privados, tipos e tamanho limitados no bucket, caminho por estúdio, leitura conforme o registro em `anexo` | migration 5 |
| Erros | mensagens de regra (`REGRA: …`) mostradas ao usuário; demais erros viram texto genérico | `src/shared/utils/errors.ts` |
| Força bruta | rate limit do Supabase Auth; mensagem única para e-mail inexistente ou senha errada | Auth, `LoginScreen` |
| Gestão de contas | Edge Function `contas` com `service_role` só no servidor; autor identificado pelo token (`meu_acesso`), exige MFA; funções `servidor_*` só executáveis pela `service_role`; desligar ou resetar senha encerra as sessões | `supabase/functions/contas`, migration 6 |
| Funções internas | esquema `private` fora da API (o `anon` não tem USAGE); nenhuma função executável por PUBLIC, auxiliares só para `authenticated` e `service_role` | migration `20261117000001`, `supabase/tests/auditoria_2026_11_17.sql` |
| Configuração do Auth | cadastro aberto desligado; senha mínima de 10 caracteres; TOTP habilitado | painel do Supabase → Authentication |
| Contas de teste | senhas aleatórias em arquivo local ignorado; no banco só o hash | `scripts/criar-contas-teste.mjs` |
| Alertas | pg_cron a cada 15 min: leitura em massa de CPF/RG, redefinições de senha, exclusões em massa, desligamentos, licença vencendo; só o SUPER_ADMIN vê | `private.verificar_alertas()`, tela Auditoria |
| Rotação de chave | `private.rotacionar_chave_pii()` recifra tudo numa transação; só pelo SQL Editor | migration de alertas e chave |
| MFA perdido | SUPER_ADMIN remove o autenticador do admin (Edge Function), sessões encerradas, ação no log | `resetar_mfa` |
| CAPTCHA | Cloudflare Turnstile no login (web e Android), validado pelo Supabase Auth; chave secreta só no painel do Supabase; no Android a WebView só carrega a própria página e o Turnstile | `src/features/acesso/components/Captcha*.tsx` |
| Backups | dump diário cifrado (GPG AES-256) via GitHub Actions; chave de PII guardada à parte; restauração testada em projeto separado | `.github/workflows/backup.yml`, `docs/backups.md` |

## Avisos do Supabase aceitos

O verificador do Supabase lista as RPCs `security definer` chamáveis por usuários logados (`meu_acesso`, `orcamento_*`, `cliente_*`, `tatuador_*`, `estudio_renovar_licenca`). É intencional: cada uma confere perfil, estúdio e dono antes de agir, e é o único caminho para as operações que a tabela não permite fazer direto.

## Pendências

- Ligar o CAPTCHA (contas Cloudflare e Supabase) e os backups (repositório e segredos no GitHub): passo a passo na etapa 5 de [docs/plano.md](docs/plano.md) e em [docs/backups.md](docs/backups.md).
- A CORS da Edge Function aceita qualquer origem (o acesso depende do token); restringir ao domínio do app quando houver deploy web.
- Alertas aparecem no app; aviso por e-mail exige SMTP próprio.

## Como verificar

- `pnpm run typecheck`, `pnpm run lint`, `pnpm test`.
- No SQL Editor, cada arquivo de `supabase/tests/` (não grava nada): `rls_e_fluxos.sql` mostra `ok = true` em todas as linhas; os demais mostram `ok = total`.
