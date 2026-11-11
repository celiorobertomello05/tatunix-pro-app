# Plano de implementação

Ordem: a mesma do [mapeamento](mapeamento-features.md). Cada etapa entra com tela, serviço, regra no banco (quando faltar) e teste.

## Etapa 0 — base (pronta)

- [x] Expo + TypeScript rodando na web e no Android (`pnpm dev`, `pnpm export:android`).
- [x] Schema completo no Supabase com RLS por estúdio (`supabase/migrations`): todas as tabelas da versão Java.
- [x] Regras no servidor: fluxo de orçamento (RPCs), agenda sem conflito (constraint de exclusão), limite de tatuadores do plano, renovação de licença, resumo financeiro com comissão, notificações automáticas, anonimização de cliente.
- [x] Segurança desde o início: MFA obrigatório para ADMIN/SUPER_ADMIN (RLS exige `aal2`), CPF/RG cifrados com chave no Vault, log de auditoria por trigger, sessão fora do `localStorage`, Storage privado.
- [x] Login, cadastro do autenticador (TOTP), tela de bloqueio e painel por perfil.
- [x] Testes: regras puras (`pnpm test`) e RLS/fluxos (`supabase/tests/rls_e_fluxos.sql`, 23 casos).

## Etapa 1 — gestão de contas (Edge Functions com `service_role` só no servidor)

1. `convidar-usuario`: SUPER_ADMIN cria estúdio + admin; ADMIN cria o login do tatuador (respeita o limite do plano). Convite por e-mail com link para definir a senha.
2. `resetar-senha` (SUPER_ADMIN → admin; ADMIN → tatuador) e `desligar-tatuador` (desativa perfil e encerra as sessões com `auth.admin.signOut`).
3. Desligar cadastros abertos no Auth (*Allow new users to sign up* = off) e senha mínima de 10 caracteres no painel do Supabase.
4. Navegação com menu por perfil (padrão de pilha do SOS Estudante) e tela de Configurações (nome, foto, senha).

## Etapa 2 — operação do estúdio

1. Clientes: lista com busca (nome, telefone, CPF via `cliente_buscar_por_cpf`), ficha, documentos cifrados, excluir (anonimiza).
2. Tatuadores: cadastro, comissão, cor da agenda, CPF cifrado.
3. Agenda: dia por tatuador, criar/editar com aviso de conflito, mudar status.
4. Orçamentos: tela do tatuador (enviar, corrigir, cancelar) e do admin (pendentes, aprovar, revisar, negar).
5. Notificações em tempo real (Realtime na tabela `notificacao`).

## Etapa 3 — dinheiro e relatórios

1. Financeiro do mês com metas; comissões por tatuador (`financeiro_por_tatuador`).
2. Caixa: lançamentos e painel entradas/saídas/saldo.
3. Relatórios por período (faturamento, ticket médio, sessões por status, ranking).

## Etapa 4 — apoio

1. Anexos e foto de perfil (Storage privado, URLs assinadas, só imagem/PDF, 10 MB).
2. Estoque com alertas de mínimo.
3. Avaliações e ranking.
4. Marketing: aniversariantes, sem retorno, retenção, link de WhatsApp.
5. Painel do SUPER_ADMIN: criar/editar/bloquear estúdio, renovar licença, ver log de auditoria.

## Etapa 5 — pendências de segurança operacionais

| Item | Como | Status |
|---|---|---|
| CAPTCHA no login | Cloudflare Turnstile habilitado no Supabase Auth; widget na web e WebView no Android passando `captchaToken` | a fazer |
| Backups | Plano gratuito não tem backup diário baixável: GitHub Action diária com `pg_dump` (conexão em secret do repositório), artefato cifrado e retenção de 7 dias; teste de restauração mensal num projeto separado. No plano Pro, ativar PITR | a fazer |
| Alertas | consulta diária no `log_auditoria` (ex.: muitos `VER_DOCUMENTOS` ou desativações) com aviso por e-mail | a fazer |
| Rotação da chave de PII | função que recifra CPF/RG com chave nova do Vault | a fazer |
| Build de produção | EAS (`eas.json` com perfis development/preview/production), como no SOS Estudante | a fazer |
