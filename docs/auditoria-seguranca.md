# Auditoria de segurança — app Expo + Supabase

Primeira auditoria: 15/11/2026. Revisão: 17/11/2026 (logo abaixo).

Como foi feita:
- verificadores do Supabase (Security e Performance Advisors);
- leitura das migrations, policies, RPCs, Edge Function e código do app;
- testes no banco simulando cada perfil (`supabase/tests/`);
- `pnpm audit`.

Referências: a mesma checklist de 20 itens e os pilares da Fortinet usados na versão Java (`docs/auditoria-saas.md` do repositório `tatunix-pro`).

Legenda: ✅ atende · 🔧 corrigido nesta auditoria · ⚠️ risco aceito · ⏳ pendente (depende de conta externa ou plano pago)

## Revisão de 17/11/2026

Feita com as skills de segurança e de arquitetura do Obsidian: `audit-rls`, `audit-policies`, `audit-rpc-functions`, `audit-sensitive-columns`, `audit-storage`, `audit-auth`, `audit-realtime`, `audit-api-exposure`, `security-audit`, `codigo-seguro`, `desenvolvimento-seguro`, `clean-architecture`, `kent-beck-style`, `codigo-limpo`, `patterns-and-refactoring`, `frontend-conventions` e `arquitetura-software`.

**Como:** Security e Performance Advisors do Supabase; consultas só de leitura ao catálogo do Postgres (RLS, policies, grants por papel, funções `security definer`, buckets, Realtime); leitura do código (segredos, WebView, `Linking`, variáveis de ambiente, logs); `pnpm audit --prod`; testes do banco (`supabase/tests/`) e do app (`pnpm test`); todas as telas abertas nos 3 perfis em 1280px e 375px.

**O que está em ordem:** RLS e policies em todas as tabelas; nenhuma tabela liberada para o `anon`; nenhuma policy `true`; todas as funções `security definer` com `search_path` fixo; buckets privados com tamanho e tipo limitados; Realtime só em `notificacao`; colunas de CPF/RG fora dos grants; sem segredos no código nem no histórico; `pnpm audit` limpo; migrations do repositório iguais às do banco.

| ID | Achado | Gravidade | Correção | Teste |
|---|---|---|---|---|
| AU-07 | 20 funções do esquema `private` com EXECUTE para PUBLIC (padrão do Postgres). O `anon` não tem USAGE no esquema, então não as alcançava | baixa (endurecimento) | migration `20261117000001_privilegio_minimo_private.sql` (aplicada): sem PUBLIC; auxiliares só para `authenticated` e `service_role` | `auditoria_2026_11_17.sql` (4/4) |
| AU-08 | A WebView do CAPTCHA no Android navegava para qualquer `https://` e abria janelas novas (OWASP Mobile) | baixa | `onShouldStartLoadWithRequest` só aceita a própria página e `challenges.cloudflare.com`; `setSupportMultipleWindows={false}` | revisão de código |
| AU-09 | Ícones mandavam props só de Android/iOS para o `<svg>` da web: erro do React no console em toda tela | qualidade | `aria-hidden` na web e props nativas no celular | console limpo nas 3 contas |
| AU-10 | Testes do banco quebrados: conflito de horário dependia de uma sessão "hoje" nos dados de demonstração; checagem do CPF cifrado falhava com o byte 0x00 | qualidade | o teste cria as duas sessões; o CPF é procurado direto nos bytes cifrados | `rls_e_fluxos.sql` (30/30), `etapa4_apoio.sql` (17/17) |

**Riscos aceitos (continuam):** MFA opcional (decisão do autor em 16/11; ativar ao menos para os ADMIN); RPCs `security definer` chamáveis por contas logadas (é o caminho das regras, cada uma confere perfil, estúdio e dono); proteção contra senhas vazadas só no plano Pro; índices ainda sem uso (volume baixo).

**Pendências que dependem do autor:** segredos do backup no GitHub (`SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`); widget do Turnstile; `TATUNIX_ORIGENS` e cabeçalhos CSP/HSTS no deploy web.

## Checklist de 20 itens

| # | Item | Status | Como está |
|---|---|---|---|
| 1 | Esconder chaves de API | ✅ | O app só tem a URL e a chave publishable. A `service_role` vive só na Edge Function `contas`. O `.env` é ignorado pelo Git. |
| 2 | Limpar segredos do Git | ✅ | Busca no histórico por chaves `sb_publishable_`/`sb_secret_`, JWT e hashes bcrypt: nada. A CI roda gitleaks. |
| 3 | Chave pública do banco | ✅ | A chave publishable é pública por definição; quem protege os dados é o RLS. |
| 4 | RLS | ✅ | RLS em todas as tabelas e grants por coluna. Testes de isolamento entre estúdios e entre perfis. |
| 5 | Criptografia de dados | ✅ | CPF/RG com `pgp_sym_encrypt` (AES-256) e chave no Vault, com rotação (`private.rotacionar_chave_pii`). HTTPS do Supabase. |
| 6 | Autenticação no servidor | ✅ | O perfil, o estúdio e o MFA vêm do banco (`meu_acesso`) e nunca do app. A Edge Function confere tudo pelo token. |
| 7 | Restringir acessos | ⚠️ | MFA **opcional** desde 16/11/2026, por decisão do autor (cada conta ativa em Configurações; quem ativou só recebe dados com `aal2`). Conta desativada ou licença vencida corta o acesso na hora. **AU-01:** sessão concluída travada para o tatuador. |
| 8 | Bloquear mass assignment | 🔧 | Grants por coluna e triggers que fixam o estúdio e protegem plano/perfil. **AU-02:** `foto_path` só aponta para o arquivo da própria conta. |
| 9 | Proteger cookies | ✅ | Não há cookies nem `localStorage`: na web a sessão fica só em memória; no Android, no Keystore. |
| 10 | Hash nas senhas | ✅ | bcrypt do Supabase Auth; senha mínima de 10 caracteres no painel e no app. |
| 11 | Rate limit | ✅ | Limites do Supabase Auth (login, MFA). Alertas a cada 15 min para abuso nas RPCs (leitura em massa de CPF, exclusões). |
| 12 | Proteção contra bots | ⏳ | O código do CAPTCHA (Turnstile) está pronto; falta criar o widget na Cloudflare ([plano.md](plano.md)). O cadastro aberto está desligado. |
| 13 | Queries parametrizadas | ✅ | supabase-js e RPCs parametrizadas. A busca usa `ilike` com os caracteres especiais removidos (`clientesService`). |
| 14 | Validação dos inputs | ✅ | Constraints e `REGRA:` no banco; validação no app só para ajudar o usuário. |
| 15 | Vazar conteúdo | ✅ | `mensagemAmigavel` esconde SQL e stack trace. O login dá a mesma mensagem para conta inexistente ou senha errada. O log de auditoria guarda só os nomes dos campos. |
| 16 | Restringir uploads | ✅ | Buckets privados com tipo e tamanho limitados no servidor, caminho por estúdio e URLs assinadas de 5 min. |
| 17 | Enxugar respostas da API | ✅ | `select` com colunas explícitas; colunas cifradas fora dos grants. |
| 18 | Cabeçalhos de segurança | ⚠️ | A API é do Supabase (cabeçalhos dele). No site web, os cabeçalhos (CSP, HSTS) se configuram na hospedagem: [deploy.md](deploy.md). |
| 19 | Forçar HTTPS | ✅ | O Supabase só aceita HTTPS; a hospedagem web também deve forçar. |
| 20 | Varredura de dependências | ✅ | `pnpm audit --prod`: nenhuma vulnerabilidade (o alerta do `minimatch` foi resolvido com override do pnpm). A CI roda o audit e o gitleaks em todo push e PR. |

## Achados e correções desta auditoria

| ID | Achado | Gravidade | Correção | Teste |
|---|---|---|---|---|
| AU-01 | O tatuador podia mudar o valor de uma sessão **concluída**, ou reabri-la e concluir de novo, e assim inflar a própria comissão | alta | trigger `travar_sessao_concluida`: depois de concluída, só o ADMIN altera; a Agenda esconde os botões | `auditoria_2026_11_15.sql` |
| AU-02 | Um usuário podia gravar em `foto_path` o caminho da foto de outra pessoa | baixa | `proteger_campos_perfil` exige `<pasta>/<id da própria conta>.<ext>` | idem |
| AU-03 | 5 policies recalculavam `auth.uid()` a cada linha (lento com muitos dados) | desempenho | `(select auth.uid())` nas policies | Performance Advisor limpo |
| AU-04 | 6 chaves estrangeiras sem índice | desempenho | índices em `anexo`, `avaliacao` e `item_estoque` | idem |
| AU-05 | Tatuador entrava sem segundo fator e via CPF/RG de clientes | média | MFA obrigatório para todos os perfis; o ADMIN reseta o MFA do tatuador. **Revertido em 16/11** (MFA opcional, decisão do autor): risco aceito, ver a revisão de 17/11 | `rls_e_fluxos.sql` |
| AU-06 | A CORS da Edge Function aceitava qualquer origem | baixa | variável `TATUNIX_ORIGENS` (defina no deploy web) | preflight conferido |

## Avisos do Supabase aceitos

| Aviso | Por quê |
|---|---|
| RPCs `security definer` chamáveis por usuários logados | São o único caminho para operações com regra (orçamento, documentos, licença). Cada uma confere perfil, estúdio e dono. |
| Proteção contra senhas vazadas (HaveIBeenPwned) desligada | Só existe no plano Pro. Ativar ao migrar. |
| Índices ainda não usados | Foram criados agora e passam a ser usados com o volume de dados. |

## Pilares (Fortinet)

| Pilar | Situação |
|---|---|
| Identidade e acesso | ⚠️ MFA opcional (recomendado ativar, sobretudo ADMIN), desprovisionamento imediato, privilégio mínimo por perfil e dono |
| Isolamento entre locatários | ✅ RLS e testes de isolamento |
| Segurança das APIs | ✅ RPCs validadas; a Edge Function confere o token e o MFA e tem CORS configurável |
| Configuração segura | ✅ migrations versionadas, `.env.example`, configuração do Auth documentada |
| Proteção de dados | ✅ CPF/RG cifrados, anonimização (LGPD), arquivos privados |
| Monitoramento | ✅ log de auditoria e alertas a cada 15 min (aviso por e-mail exige SMTP próprio) |
| Continuidade | ⏳ workflow de backup pronto; falta cadastrar os segredos no GitHub ([backups.md](backups.md)) |
| Fornecedores | ✅ Supabase (São Paulo), Cloudflare Turnstile (opcional), Google Fonts |
| Pessoas | ⏳ orientar os estúdios: autenticador no celular pessoal, não compartilhar conta |

## O que falta (em ordem)

1. Ligar o CAPTCHA (Cloudflare Turnstile): conta e widget.
2. Cadastrar os segredos do backup no GitHub e testar uma restauração.
3. No deploy web: `TATUNIX_ORIGENS` na Edge Function e cabeçalhos CSP/HSTS na hospedagem.
4. Plano Pro: proteção contra senhas vazadas, tempo máximo de sessão e PITR.
5. Login com Google (planejado: [plano.md](plano.md), etapa 6) sem abrir cadastro: só entra quem já tem perfil.

## Como repetir

- Supabase → Advisors → Security e Performance.
- Rodar todos os arquivos de `supabase/tests/` no SQL Editor (resultado `ok = total`).
- `pnpm audit --prod --audit-level high` e a CI (gitleaks).
