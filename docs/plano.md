# Plano de implementação

Ordem: a mesma do [mapeamento](mapeamento-features.md). Cada etapa entra com tela, serviço, regra no banco (quando faltar) e teste.

## Etapa 0 — base (pronta)

- [x] Expo + TypeScript rodando na web e no Android (`pnpm dev`, `pnpm export:android`).
- [x] Schema completo no Supabase com RLS por estúdio (`supabase/migrations`): todas as tabelas da versão Java.
- [x] Regras no servidor: fluxo de orçamento (RPCs), agenda sem conflito (constraint de exclusão), limite de tatuadores do plano, renovação de licença, resumo financeiro com comissão, notificações automáticas, anonimização de cliente.
- [x] Segurança desde o início: MFA obrigatório para todos os perfis (RLS exige `aal2`), CPF/RG cifrados com chave no Vault, log de auditoria por trigger, sessão fora do `localStorage`, Storage privado.
- [x] Login, cadastro do autenticador (TOTP), tela de bloqueio e painel por perfil.
- [x] Testes: regras puras (`pnpm test`) e RLS/fluxos (`supabase/tests/rls_e_fluxos.sql`, 26 casos).

## Etapa 1 — gestão de contas (pronta)

- [x] Edge Function `contas` (`supabase/functions/contas`), com a `service_role` só no servidor. Identifica quem chama pelo próprio token (`meu_acesso`: perfil, estúdio, bloqueio e MFA):
  - SUPER_ADMIN: criar estúdio + conta do admin (licença inicial pela periodicidade, limite padrão do plano), resetar senha de admin;
  - ADMIN: criar o login do tatuador, resetar a senha dele, desligar (bloqueia o login e encerra as sessões) e reativar (respeita o limite do plano).
  - Toda ação fica no `log_auditoria` com o autor.
- [x] Auth no painel do Supabase: cadastro aberto desligado, senha mínima de 10 caracteres, TOTP habilitado.
- [x] Menu por perfil e telas: Estúdios (SUPER_ADMIN: criar, renovar, bloquear/ativar, mudar plano e limite, resetar senha do admin), Tatuadores (ADMIN: cadastro, comissão, cor, acesso, desligar/reativar), Configurações (nome, senha; ADMIN: contato e metas do estúdio).
- [ ] Foto de perfil (vai junto com os anexos na Etapa 4).
- [ ] Convite por e-mail em vez de senha inicial definida pelo admin (exige SMTP próprio; o SMTP padrão do Supabase só envia 2 e-mails por hora).

## Etapa 2 — operação do estúdio (pronta)

- [x] Clientes: busca por nome, telefone ou CPF (hash, sem decifrar), ficha com contato, endereço, WhatsApp, documentos cifrados (mostrar sob demanda, leitura no log), histórico de sessões e exclusão que anonimiza (LGPD). Trocar só o CPF não apaga o RG.
- [x] Agenda: navegação por dia, criar/editar (ADMIN escolhe o tatuador; TATUADOR usa o próprio), conflito de horário barrado pelo banco com mensagem clara, concluir, faltou, cancelar, reabrir e remover.
- [x] Orçamentos: TATUADOR envia, corrige após revisão e cancela; ADMIN aprova, pede revisão (com observação) ou nega (motivo opcional); filtros "pendentes" e "todos".
- [x] Notificações em tempo real (Realtime com RLS), contador no menu, marcar uma ou todas como lidas.
- [x] Testes: 15 de regras puras; `supabase/tests/etapa2_clientes_agenda.sql` (8 casos).
- [ ] CPF do tatuador na tela de Tatuadores (a RPC `tatuador_definir_cpf` já existe).
- [ ] Busca de endereço pelo CEP (ViaCEP), como na versão Java.
- [ ] Seletor de data/hora nativo (hoje são campos de texto AAAA-MM-DD e HH:MM).

## Etapa 3 — dinheiro e relatórios (pronta)

- [x] Financeiro do mês (ADMIN): bruto, comissões, líquido, barras de meta (só quando definidas) e quanto pagar a cada tatuador (`financeiro_por_tatuador`).
- [x] Caixa: entradas (sessões concluídas + lançamentos), saídas, saldo, novo lançamento com forma de pagamento e remoção lógica (`financeiro_painel`).
- [x] Relatórios por período (até 1 ano): faturamento, ticket médio, comissões, líquido, sessões por status, ranking de tatuadores e principais clientes (`relatorio_periodo`).
- [x] Todas as funções são `security invoker` (o RLS vale) e recusam quem não é ADMIN com MFA.
- [x] Testes: 17 de regras puras; `supabase/tests/etapa3_financeiro.sql` (13 casos).
- [ ] Exportar relatório (PDF/CSV).

## Etapa 4 — apoio (pronta)

- [x] Anexos (Storage privado, URLs assinadas de 5 min, só imagem raster ou PDF, 10 MB, nome UUID): documentos e termos na ficha do cliente; fotos e arquivos da sessão na agenda; imagem de referência no orçamento (só o tatuador dono, com o orçamento em aberto). Upload que falha no registro apaga o arquivo.
- [x] Foto de perfil (5 MB, sem SVG) em Configurações e no cabeçalho; visível só para o mesmo estúdio.
- [x] Estoque (ADMIN): cadastro, ajuste rápido de quantidade, alerta e filtro "para repor", valor em estoque.
- [x] Avaliações: ADMIN avalia sessões concluídas (1 por sessão, nota 1–5) e remove; ranking agregado para ADMIN e TATUADOR; o tatuador vê as próprias.
- [x] Marketing (ADMIN): aniversariantes do mês, clientes sem retorno (3/6/12 meses), retenção, atalho de WhatsApp.
- [x] Log de auditoria: SUPER_ADMIN vê tudo; ADMIN vê o do estúdio (só nomes de campos).
- [x] Testes: 19 de regras puras; `supabase/tests/etapa4_apoio.sql` (17 casos).
- [ ] Câmera direta para fotos do resultado (hoje: galeria ou arquivo).
- [ ] Limpeza periódica de arquivos de anexos removidos (registro inativo) no Storage.

## Etapa 5 — segurança operacional (código pronto; falta configurar contas externas)

| Item | Como ficou | Status |
|---|---|---|
| Alertas | `private.verificar_alertas()` roda a cada 15 min (pg_cron) sobre o `log_auditoria`: leitura em massa de CPF/RG, muitas redefinições de senha, exclusão em massa de clientes, muitos tatuadores desligados, licença vencendo. Sem duplicar na mesma hora. SUPER_ADMIN vê e resolve na tela Auditoria | pronto |
| Rotação da chave de PII | `select private.rotacionar_chave_pii();` no SQL Editor: chave nova no Vault, recifra CPF/RG e recalcula o hash de busca numa transação. O app não consegue chamar | pronto |
| MFA perdido | SUPER_ADMIN reseta o autenticador do admin (Edge Function `contas`, ação `resetar_mfa`), encerra as sessões e registra no log | pronto |
| CAPTCHA no login | Cloudflare Turnstile: widget na web e WebView no Android passando `captchaToken`. Desligado enquanto `EXPO_PUBLIC_TURNSTILE_SITE_KEY` estiver vazia | **falta configurar** (ver abaixo) |
| Backups | `.github/workflows/backup.yml`: `pg_dump` diário cifrado com GPG, artefato de 7 dias; restauração em [backups.md](backups.md) | **falta o repositório no GitHub e os segredos** |
| Build Android | `eas.json` com perfis development, preview (APK) e production (AAB) | **falta `eas init` na sua conta Expo** |
| Testes | `supabase/tests/etapa5_alertas_chave.sql` (12 casos) | pronto |

### Para ligar o CAPTCHA (passo a passo)

1. Cloudflare → Turnstile → **Add widget**. Hostnames: `localhost` e o domínio do app. Modo: *Managed*.
2. Copie a **Site Key**, que é pública, para o `.env`, em `EXPO_PUBLIC_TURNSTILE_SITE_KEY`, e o domínio em `EXPO_PUBLIC_TURNSTILE_BASE_URL`.
3. Supabase → Authentication → **Attack Protection** → Enable CAPTCHA → Turnstile → cole a **Secret Key**. Ela fica só no Supabase, nunca no app nem no repositório.
4. Reinicie o app (`pnpm dev`). O login passa a exigir o desafio.

Faça o passo 3 **depois** do passo 2. Se o CAPTCHA for ligado no Supabase com o app sem a chave pública, ninguém consegue entrar.

## Etapa 6 — login com Google (código pronto, desligado)

> O código já está no app (`authService.entrarComGoogle`, botão no login). Ele fica **desligado** até `EXPO_PUBLIC_GOOGLE_LOGIN=true` no `.env`. Antes de ligar, faça a configuração abaixo no Google Cloud e no Supabase. O redirecionamento do app é `Linking.createURL("auth/callback")`: na web, `<site>/auth/callback`; no app instalado, `tatunixpro://auth/callback`; no Expo Go, o endereço `exp://…` mostrado pelo terminal.

Objetivo: entrar com a conta Google **sem abrir cadastro**. Só entra quem já tem perfil no Tatunix, criado pelo estúdio ou pelo suporte, e o MFA continua obrigatório.

### Como vai funcionar

1. O dono cria o acesso do tatuador como hoje, com o mesmo e-mail da conta Google dele.
2. A pessoa toca em **"Entrar com Google"**. O Supabase confere o Google e, como o e-mail já existe e está confirmado, liga a identidade Google à conta existente (*identity linking* automático).
3. Com o cadastro aberto desligado, um e-mail Google **sem** conta prévia é recusado pelo próprio Supabase. Mesmo que passasse, não teria `perfil_usuario`, e o RLS não entrega nada (tela "Acesso indisponível").
4. Depois do Google, a tela de verificação em duas etapas aparece igual. O Google não substitui o TOTP do Tatunix.

### Passos de configuração (fora do código)

- Google Cloud Console → credenciais OAuth:
  - cliente **Web**, com a URL de callback do Supabase (`https://<projeto>.supabase.co/auth/v1/callback`);
  - cliente **Android**, com o pacote `br.com.tatunix.app` e o SHA-1 da chave do EAS.
- Supabase → Authentication → Providers → Google: Client ID e Client Secret. O **secret** fica só no Supabase.
- Supabase → Authentication → URL Configuration: em Redirect URLs, o site web e `tatunixpro://auth/callback` para o app.

### Mudanças no código

- `authService.entrarComGoogle()`:
  - na web, `signInWithOAuth({ provider: "google", options: { redirectTo } })`;
  - no Android, `expo-web-browser` + `exchangeCodeForSession`, com PKCE, como no SOS Estudante (`authRedirectUrl`).
- `LoginScreen`: botão "Entrar com Google" abaixo do ENTRAR, visível só se `EXPO_PUBLIC_GOOGLE_LOGIN=true`.
- Testes: conta Google sem perfil é recusada; conta com perfil continua exigindo `aal2`.

### Riscos e cuidados

- Contas Google sem verificação em duas etapas: por isso o TOTP do Tatunix continua obrigatório.
- E-mail da conta Google diferente do cadastrado: o login não liga as contas. O dono corrige o e-mail do acesso, ou a pessoa usa e-mail e senha.
