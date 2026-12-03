# Mapeamento de funcionalidades — Tatunix Pro (Java → Expo + Supabase)

Engenharia reversa da versão Spring Boot 3.5 / MySQL / React (repositório `tatunix-pro`), feita só por leitura. Fontes:
`backend/src/main/java/br/com/tatunix/**`, migrations Flyway V1 a V25, `frontend/src/**` e `docs/*.md`
(`arquitetura`, `api`, `telas`, `seguranca`, `auditoria-saas`).

A coluna **Supabase** diz como cada item é replicado nesta versão. Ordem das seções = ordem de implementação.

---

## 1. Perfis e multi-tenant

| Perfil | Quem é | Estúdio | O que faz |
|---|---|---|---|
| `SUPER_ADMIN` | dono da plataforma | nenhum (`estudio_id` nulo) | cria estúdios e o admin de cada um, define plano/periodicidade/limite, renova licença, ativa/bloqueia, reseta senha do admin |
| `ADMIN` | dono do estúdio | obrigatório | vê o estúdio inteiro: agenda, clientes, tatuadores, financeiro, caixa, comissões, relatórios, estoque, marketing, avaliações; decide orçamentos |
| `TATUADOR` | profissional do estúdio | obrigatório | vê a própria agenda e os próprios ganhos, envia orçamentos, consulta e cadastra clientes |

Regras de acesso (Java → Supabase):

| Regra no Java | Onde | Supabase |
|---|---|---|
| Estúdio sempre vem do usuário logado, nunca do corpo | `Acesso.estudioDo` | funções `private.estudio_atual()` usadas no RLS e `default` nas colunas; trigger impede trocar `estudio_id` |
| Perfil por rota (`/estoque/**` só ADMIN etc.) | `SecurityConfig` | policies por tabela com `private.perfil_atual()` |
| Dono do registro (tatuador só mexe no que é dele) | `OrcamentoService`, `AgendamentoController.validarPermissaoTatuador` | policies com `tatuador_id = private.tatuador_atual()` |
| Registro alheio responde 404, nunca 403 | controllers | RLS filtra a linha: para o cliente ela simplesmente não existe |
| Usuário desativado, estúdio inativo ou licença vencida perdem o acesso na hora (inclusive refresh) | `UsuarioDetails.motivoDoBloqueio`, `Estudio.motivoDoBloqueio` | `private.acesso_liberado()` em **todas** as policies; RPC `meu_acesso()` devolve o motivo para a tela |
| Desligar tatuador bloqueia o login e revoga refresh tokens | `TatuadorController.excluir` | `perfil_usuario.ativo = false` corta o RLS na hora; Edge Function chama `auth.admin.signOut`/ban (próxima etapa) |

## 2. Entidades e campos

Tipos: no MySQL os ids eram `BIGINT`; aqui são `uuid` (`gen_random_uuid()`), e o usuário é o `auth.users.id`.

### estudio (V1, V3, V13, V14, V19)
`nome`*, `email`, `telefone`, `ativo` (padrão true), `periodicidade` (coluna `plano` no Java: MENSAL, TRIMESTRAL, SEMESTRAL, ANUAL),
`tier`* (STARTER, PRO, PREMIUM), `data_inicio`, `data_vencimento`, `limite_tatuadores`* (padrão do tier, pode ser maior com extras),
`meta_faturamento`, `meta_liquido`, `meta_sessoes` (nulas = sem meta), `criado_em`, `atualizado_em`.

### usuario → `perfil_usuario` (V1, V2, V15)
Java: `nome`*, `email`* único, `senha` (BCrypt), `perfil`*, `ativo`, `estudio_id` (nulo só para SUPER_ADMIN), `foto_url`.
Supabase: e-mail e senha ficam no **Supabase Auth**; `perfil_usuario(id = auth.users.id, estudio_id, nome, perfil, ativo, foto_path)`.
A tabela `refresh_token` (V21) deixa de existir: o Supabase Auth faz a rotação.

### cliente (V4, V5)
`nome`* (único obrigatório, LGPD), `telefone`, `email`, `data_nascimento`, `observacoes`, `cpf`, `rg`, `instagram`,
endereço (`cep`, `logradouro`, `numero`, `complemento`, `bairro`, `cidade`, `estado`), `ativo`.
**Novo:** CPF e RG cifrados em repouso (`cpf_cifrado`, `rg_cifrado` em `bytea`, chave no Supabase Vault).

### tatuador (V6, V7)
`nome`*, `cpf`, `data_nascimento`, `telefone`, `whatsapp`, `email`, `instagram`, `especialidade`, `percentual_comissao` (0–100),
`chave_pix`, `cor_agenda` (#RRGGBB), `data_contratacao`, `observacoes`, `ativo`, `usuario_id` (login vinculado, opcional).

### agendamento (V8)
`tatuador_id`*, `cliente_id`*, `inicio`*, `fim`* (> início), `status` (AGENDADO, CONCLUIDO, CANCELADO, FALTOU), `valor`, `descricao`, `ativo`.

### orcamento (V16, V23, V25)
`tatuador_id`*, `cliente_nome`*, `descricao`*, `local_corpo`, `largura_cm`, `altura_cm`, `valor_proposto`, `prazo_estimado`*,
`observacao_tatuador`, `status` (PENDENTE, CONTRAPROPOSTA, APROVADO, NEGADO, CANCELADO), `obs_contraproposta` (motivo/observação do estúdio),
`criado_em`, `respondido_em`.

### movimentacao (V9) — caixa
`tipo`* (ENTRADA, SAIDA), `descricao`*, `valor`* (> 0), `forma_pagamento` (PIX, CARTAO, DINHEIRO, OUTRO), `data`*, `ativo`.

### anexo (V10, V12, V17)
Pertence a **um** de: `agendamento_id`, `cliente_id`, `orcamento_id`. `tipo` (REFERENCIA, RESULTADO, TERMO, OUTRO), `nome_original`,
`caminho` (→ chave no Supabase Storage), `content_type`, `tamanho`, `ativo`.

### item_estoque (V11)
`nome`*, `categoria`, `quantidade`*, `unidade`, `estoque_minimo`*, `preco_custo`, `ativo`.

### avaliacao (V20)
`agendamento_id`* (único: uma avaliação por sessão), `nota`* (1 a 5), `comentario`. Cliente e tatuador vêm do agendamento.

### notificacao (V18)
`usuario_destinatario_id`*, `tipo`*, `mensagem`*, `referencia_id`, `referencia_tipo` (ORCAMENTO, AGENDAMENTO), `lida`.

### Novas nesta versão
- `log_auditoria`: quem, quando, estúdio, ação, tabela, id do registro e campos alterados (sem dados pessoais em claro).

## 3. Planos e licença

| Tier | Tatuadores (padrão) | Preço/mês |
|---|---|---|
| STARTER | 1 | R$ 79 |
| PRO | 3 | R$ 149 |
| PREMIUM | 10 | R$ 249 |

- Extra: +R$ 30/mês por tatuador acima do padrão (o `limite_tatuadores` gravado pode ser maior que o do tier).
- Ao criar o estúdio, se o limite não vier, usa o padrão do tier.
- Cadastrar tatuador ativo além do limite → erro "Limite de tatuadores do plano atingido (N). Para adicionar mais, faça upgrade do plano."
- **Renovar:** base = vencimento atual, ou hoje se já venceu/está vazio; soma 1, 3, 6 ou 12 meses conforme a periodicidade.
- Editar estúdio não mexe no vencimento (só para corrigir cadastro).
- Estúdio inativo ou vencido: ninguém do estúdio acessa ("Acesso bloqueado: a licença venceu em …").

Supabase: tabela `estudio` só é alterável pelo SUPER_ADMIN; RPC `renovar_licenca` e trigger `limite_tatuadores` no banco.

## 4. Fluxos

### 4.1 Orçamento (tatuador envia, estúdio decide)
```
PENDENTE ──aprovar──> APROVADO
PENDENTE ──negar────> NEGADO            (motivo opcional em obs_contraproposta)
PENDENTE ──revisão──> CONTRAPROPOSTA ──reenviar──> PENDENTE   (limpa obs e respondido_em)
PENDENTE | CONTRAPROPOSTA ──cancelar──> CANCELADO
```
- Só o TATUADOR cria (status inicial PENDENTE; estúdio e tatuador vêm do login).
- Tatuador edita/reenvia/cancela/anexa imagem só nos próprios e só em PENDENTE ou CONTRAPROPOSTA.
- ADMIN só decide orçamentos PENDENTE do próprio estúdio; grava `respondido_em`.
- Transição proibida → 409 "Este orçamento não pode mais ser alterado (status atual: X)".
- Notificações: enviar/reenviar/cancelar → todos os ADMIN do estúdio; aprovar/negar/revisão → usuário do tatuador.

Supabase: RPCs `orcamento_enviar`, `orcamento_reenviar`, `orcamento_cancelar`, `orcamento_aprovar`, `orcamento_negar`, `orcamento_pedir_revisao`
(`security definer`, checam perfil, dono e status); tabela sem `insert/update` direto pelo cliente.

### 4.2 Agenda sem conflito
- Lista por dia: ADMIN vê todos; TATUADOR só os dele. Histórico do cliente idem.
- Criar/editar: TATUADOR sempre usa o próprio cadastro; ADMIN escolhe o tatuador (do estúdio). Cliente tem que ser do estúdio.
- `fim > inicio`, senão 400.
- **Conflito:** existe outro agendamento ativo, `AGENDADO`, do mesmo tatuador com `inicio < novo_fim and fim > novo_inicio` (ignora o próprio na edição) → 409.
- Status: AGENDADO, CONCLUIDO, CANCELADO, FALTOU. Tatuador só muda os dele.
- Excluir = lógico (`ativo = false`).
- Notificações: ADMIN cria/edita/cancela/remove sessão → tatuador; qualquer um conclui → admins ("Sessão concluída: cliente com tatuador (R$ valor)").

Supabase: **constraint de exclusão** `EXCLUDE USING gist (tatuador_id with =, tstzrange(inicio, fim) with &&) where (ativo and status = 'AGENDADO')` —
o conflito é impossível mesmo com duas requisições simultâneas (o Java tinha condição de corrida).

### 4.3 Comissão e financeiro
- Só conta sessão `CONCLUIDO` e ativa, no mês (`inicio` dentro do mês).
- `comissão = valor × percentual_comissao / 100`, arredondado em 2 casas (HALF_UP); valor nulo = 0.
- Resumo do mês: bruto, comissões, líquido do estúdio (= bruto − comissões; nulo para TATUADOR), nº de sessões. TATUADOR vê só os dele.
- Por tatuador (ADMIN): bruto, comissão e quantidade por tatuador.
- Painel de caixa (ADMIN): entradas = sessões concluídas + lançamentos ENTRADA; saídas = lançamentos SAIDA; saldo.
- Metas do mês (faturamento, líquido, sessões) com barra de progresso só quando definidas.
- Relatórios por período: faturamento, ticket médio, sessões por status, ranking de tatuadores, clientes.

Supabase: views/RPCs `financeiro_resumo(ano, mes)`, `financeiro_por_tatuador`, `financeiro_painel` com `security invoker` (o RLS filtra).

### 4.4 Estoque (só ADMIN)
CRUD de itens; exclusão lógica; alerta = `quantidade <= estoque_minimo` (lista "abaixo do mínimo").

### 4.5 Marketing (só ADMIN)
- Aniversariantes do mês (padrão: mês atual).
- Sem retorno: clientes sem sessão concluída há N meses (padrão 3) ou que nunca tiveram; mostra dias desde a última.
- Retenção: % de clientes ativos com mais de uma sessão concluída.
- Link de WhatsApp: só dígitos, com `55` na frente quando faltar.

### 4.6 Avaliações
- Só ADMIN registra/remove; só para sessão CONCLUIDO do estúdio; uma por sessão; nota 1–5.
- Resumo do estúdio (média, total), ranking de tatuadores (ADMIN e TATUADOR veem), meu resumo (TATUADOR), sessões avaliáveis (concluídas sem avaliação).

### 4.7 Notificações
Cada usuário só lê e marca as próprias (lista não lidas, marcar uma, marcar todas). Criadas só pelo servidor (triggers/RPCs).
Supabase: Realtime na tabela `notificacao` com RLS (`usuario_destinatario_id = auth.uid()`).

### 4.8 Anexos e foto de perfil
- Tipos: imagem ou PDF; até 10 MB; nome salvo como UUID; download só do mesmo estúdio.
- Foto de perfil: só JPG, PNG, GIF, WEBP (SVG bloqueado); vista por usuários do mesmo estúdio (SUPER_ADMIN vê todas).
- Anexo de orçamento: só o tatuador dono envia, enquanto o orçamento é editável.

Supabase: buckets **privados** `anexos` e `fotos`, caminho `estudio/<estudio_id>/…`, policies de `storage.objects` pelo primeiro segmento,
`allowed_mime_types` e `file_size_limit` no bucket, URLs assinadas temporárias.

### 4.9 Cadastros
- Cliente: ADMIN e TATUADOR criam/editam/excluem. **Excluir anonimiza** (nome "Cliente removido", apaga CPF, RG, contato, endereço, nascimento, observações) e marca inativo; o histórico de sessões fica.
- Busca por nome, CPF ou telefone (com CPF cifrado, a busca usa hash `cpf_hash` determinístico).
- Tatuador (só ADMIN): CRUD, respeitando o limite do plano; criar acesso (login) e resetar senha → Edge Function com `service_role` no servidor.
- Configurações: ADMIN edita dados do estúdio e metas; todos trocam a própria senha (mínimo 10 caracteres) e a foto.

## 5. Regras de segurança

| Controle na versão Java | Como fica aqui |
|---|---|
| BCrypt, senha mínima 10 | Supabase Auth (bcrypt); política de senha mínima 10 no painel Auth + validação na tela |
| JWT 1h + refresh 7 dias rotativo | sessão do Supabase Auth com rotação de refresh token |
| **Token no `localStorage` (risco aceito)** | **Resolvido:** Android guarda a sessão no Keystore (`expo-secure-store`); na web a sessão fica só em memória (recarregar a página pede login de novo) |
| Rate limit de login (IP e e-mail) | rate limit nativo do Supabase Auth |
| **CAPTCHA (pendente)** | Turnstile/hCaptcha nativo do Supabase Auth (`captchaToken` no `signInWithPassword`) — etapa 2 |
| **MFA para admin (pendente)** | TOTP do Supabase Auth; o RLS exige `aal2` para todos os perfis (desde 15/11/2026 também o TATUADOR), então sem o segundo fator o banco não entrega nada |
| **CPF/RG em texto (pendente)** | cifrados com `pgcrypto` e chave guardada no Supabase Vault, gerada no próprio banco (nunca no repositório) |
| **Log de auditoria (pendente)** | tabela `log_auditoria` alimentada por triggers `security definer`; ninguém escreve direto; SUPER_ADMIN lê tudo, ADMIN lê o do estúdio |
| **Backups (pendente)** | ver `docs/plano.md`: dump diário via GitHub Actions (cifrado) + teste de restauração; PITR se migrar para o plano Pro |
| Isolamento entre estúdios | RLS em toda tabela + teste SQL de isolamento |
| Mass assignment bloqueado (DTOs) | `grant` mínimo por coluna, triggers que fixam `estudio_id`/`criado_em`, mudanças de status só por RPC |
| Mensagens de erro sem detalhes | `friendlyError` no app; RPCs usam `raise exception 'REGRA: …'` com texto para o usuário |
| Enumeração de contas | mensagem única "E-mail ou senha incorretos." |
| Desprovisionamento imediato | `private.acesso_liberado()` em todas as policies |
| Segredos fora do Git | `.env` ignorado, `.env.example` versionado; app só com `EXPO_PUBLIC_SUPABASE_URL` e a chave anon; `service_role` só em Edge Functions |
| Contas de teste só em dev | geradas por `scripts/criar-contas-teste.mjs`, senhas aleatórias num arquivo local ignorado pelo Git |
| LGPD | política de privacidade, exclusão anonimiza, só nome obrigatório no cliente |

## 6. Telas (por perfil)

| Público | SUPER_ADMIN | ADMIN | TATUADOR |
|---|---|---|---|
| Login, Privacidade | Painel (estúdios e licenças), Estúdios, Configurações | Painel, Agenda, Clientes, Ficha do cliente, Tatuadores, Orçamentos (pendentes/todos), Financeiro, Caixa, Comissões, Relatórios, Estoque, Marketing, Configurações | Meu painel, Notificações, Agenda, Meus orçamentos, Clientes, Configurações |
