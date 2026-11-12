# Auditoria de segurança — app Expo + Supabase

Data: 15/11/2026.

Como foi feita:
- verificadores do Supabase (Security e Performance Advisors);
- leitura das migrations, policies, RPCs, Edge Function e código do app;
- testes no banco simulando cada perfil (`supabase/tests/`);
- `pnpm audit`.

Referências: a mesma checklist de 20 itens e os pilares da Fortinet usados na versão Java (`docs/auditoria-saas.md` do repositório `tatunix-pro`).

Legenda: ✅ atende · 🔧 corrigido nesta auditoria · ⚠️ risco aceito · ⏳ pendente (depende de conta externa ou plano pago)

## Checklist de 20 itens

| # | Item | Status | Como está |
|---|---|---|---|
| 1 | Esconder chaves de API | ✅ | O app só tem a URL e a chave publishable. A `service_role` vive só na Edge Function `contas`. O `.env` é ignorado pelo Git. |
| 2 | Limpar segredos do Git | ✅ | Busca no histórico por chaves `sb_publishable_`/`sb_secret_`, JWT e hashes bcrypt: nada. A CI roda gitleaks. |
| 3 | Chave pública do banco | ✅ | A chave publishable é pública por definição; quem protege os dados é o RLS. |
| 4 | RLS | ✅ | RLS em todas as tabelas e grants por coluna. Testes de isolamento entre estúdios e entre perfis. |
| 5 | Criptografia de dados | ✅ | CPF/RG com `pgp_sym_encrypt` (AES-256) e chave no Vault, com rotação (`private.rotacionar_chave_pii`). HTTPS do Supabase. |
| 6 | Autenticação no servidor | ✅ | O perfil, o estúdio e o MFA vêm do banco (`meu_acesso`) e nunca do app. A Edge Function confere tudo pelo token. |
| 7 | Restringir acessos | 🔧 | **MFA obrigatório para todos os perfis** (antes, só para os administradores). Conta desativada ou licença vencida corta o acesso na hora. **AU-01:** sessão concluída travada para o tatuador. |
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
| 20 | Varredura de dependências | ⚠️ | 1 alerta moderado (`minimatch`, ReDoS) dentro de `@expo/fingerprint`, ferramenta de build que não vai para o app. Nenhum alto ou crítico. |

## Achados e correções desta auditoria

| ID | Achado | Gravidade | Correção | Teste |
|---|---|---|---|---|
| AU-01 | O tatuador podia mudar o valor de uma sessão **concluída**, ou reabri-la e concluir de novo, e assim inflar a própria comissão | alta | trigger `travar_sessao_concluida`: depois de concluída, só o ADMIN altera; a Agenda esconde os botões | `auditoria_2026_11_15.sql` |
| AU-02 | Um usuário podia gravar em `foto_path` o caminho da foto de outra pessoa | baixa | `proteger_campos_perfil` exige `<pasta>/<id da própria conta>.<ext>` | idem |
| AU-03 | 5 policies recalculavam `auth.uid()` a cada linha (lento com muitos dados) | desempenho | `(select auth.uid())` nas policies | Performance Advisor limpo |
| AU-04 | 6 chaves estrangeiras sem índice | desempenho | índices em `anexo`, `avaliacao` e `item_estoque` | idem |
| AU-05 | Tatuador entrava sem segundo fator e via CPF/RG de clientes | média | MFA obrigatório para todos os perfis; o ADMIN reseta o MFA do tatuador | `rls_e_fluxos.sql` |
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
| Identidade e acesso | ✅ MFA para todos, desprovisionamento imediato, privilégio mínimo por perfil e dono |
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
