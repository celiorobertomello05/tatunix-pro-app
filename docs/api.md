# API (Supabase)

O app usa o Supabase de três formas:
- **tabelas**, protegidas por RLS;
- **funções** (RPC, `supabase.rpc(...)`);
- a **Edge Function `contas`**.

Os erros de regra chegam como `REGRA: texto para o usuário`, e o app mostra só esse texto (`src/shared/utils/errors.ts`).

Legenda dos perfis: **S** = SUPER_ADMIN, **A** = ADMIN, **T** = TATUADOR. O MFA é opcional; quem ativou precisa da sessão `aal2`.

## Tabelas

| Tabela | Ler | Escrever | Observações |
|---|---|---|---|
| `estudio` | S (todos), A/T (o próprio) | S; A só contato e metas | plano, licença e status protegidos por trigger |
| `perfil_usuario` | o próprio, mesmo estúdio, S | o próprio nome e foto | perfil, estúdio e ativo só pelo servidor |
| `tatuador` | A (todos), T (só o próprio) | A | limite do plano por trigger; CPF cifrado só por RPC |
| `cliente` | A, T | A, T | CPF/RG só por RPC; exclusão por RPC (anonimiza) |
| `agendamento` | A (todos), T (os próprios) | A, T (a própria agenda) | conflito barrado por constraint; exclusão lógica |
| `orcamento` | A (todos), T (os próprios) | só pelas RPCs `orcamento_*` | |
| `movimentacao` | A | A | caixa; exclusão lógica |
| `anexo` | conforme o registro (cliente, sessão ou orçamento) | idem | arquivo no bucket `anexos` |
| `item_estoque` | A | A | |
| `avaliacao` | A; T (das próprias sessões) | A | 1 por sessão concluída, nota 1–5 |
| `notificacao` | o destinatário | marcar como lida | criadas só pelo servidor; Realtime |
| `log_auditoria` | S (tudo), A (o estúdio) | ninguém (triggers) | só nomes de campos |
| `alerta_seguranca` | S | S (resolver) | gerados pelo pg_cron |

## Funções (RPC)

### Acesso
| Função | Perfis | Faz |
|---|---|---|
| `meu_acesso()` | todos | perfil, estúdio, plano, motivo de bloqueio e situação do MFA |

### Orçamento
| Função | Perfis | Faz |
|---|---|---|
| `orcamento_enviar(...)` | T | cria PENDENTE e avisa os admins |
| `orcamento_reenviar(p_id, ...)` | T (dono) | corrige e volta para PENDENTE |
| `orcamento_cancelar(p_id)` | T (dono) | cancela (PENDENTE ou CONTRAPROPOSTA) |
| `orcamento_aprovar(p_id)` | A | só PENDENTE |
| `orcamento_negar(p_id, p_motivo)` | A | motivo opcional |
| `orcamento_pedir_revisao(p_id, p_observacao)` | A | vira CONTRAPROPOSTA |

### Clientes e documentos
| Função | Perfis | Faz |
|---|---|---|
| `cliente_definir_documentos(id, cpf, rg)` | A, T | grava cifrado (nulo mantém, vazio apaga) |
| `cliente_documentos(id)` | A, T | decifra e registra a leitura no log |
| `cliente_buscar_por_cpf(cpf)` | A, T | busca pelo hash, sem decifrar |
| `cliente_excluir(id)` | A, T | anonimiza (LGPD) |
| `tatuador_definir_cpf(id, cpf)` / `tatuador_cpf(id)` | A (T lê o próprio) | CPF do tatuador cifrado |

### Financeiro e relatórios
| Função | Perfis | Faz |
|---|---|---|
| `financeiro_resumo(ano, mes)` | A, T | bruto, comissões, líquido (só A), sessões |
| `financeiro_por_tatuador(ano, mes)` | A | comissão de cada tatuador |
| `financeiro_painel(ano, mes)` | A | caixa: entradas, saídas e saldo |
| `relatorio_periodo(inicio, fim)` | A | faturamento, ticket médio, status, ranking, principais clientes |

### Apoio e plataforma
| Função | Perfis | Faz |
|---|---|---|
| `avaliacoes_sessoes_avaliaveis()` | A | sessões concluídas sem avaliação |
| `avaliacoes_ranking()` | A, T | média por tatuador (só agregados) |
| `marketing_painel(mes, meses)` | A | aniversariantes, sem retorno, retenção |
| `estudio_renovar_licenca(id, periodicidade)` | S | estende a partir do vencimento (ou de hoje) |

Funções `servidor_*` e as do schema `private` não são acessíveis pelo app. As primeiras só rodam com a `service_role`; as do `private` rodam dentro do banco, nas policies e nos triggers.

## Edge Function `contas`

`POST /functions/v1/contas` com o token do usuário. O corpo leva `{ "acao": ... }`:

| Ação | Perfis | Faz |
|---|---|---|
| `criar_estudio` | S | estúdio + conta do admin (desfaz tudo se algo falhar) |
| `criar_acesso_tatuador` | A | login do tatuador (e-mail e senha inicial) |
| `resetar_senha` | S (admins), A (tatuadores do estúdio) | nova senha; encerra as sessões |
| `resetar_mfa` | S | remove o autenticador de um admin |
| `desligar_tatuador` / `reativar_tatuador` | A | bloqueia/libera o login; reativar respeita o limite do plano |

Toda ação fica no `log_auditoria` com o autor.

## Storage

| Bucket | Caminho | Tipos | Limite |
|---|---|---|---|
| `anexos` | `<estudio_id>/<uuid>.<ext>` | JPG, PNG, GIF, WEBP, PDF | 10 MB |
| `fotos` | `<estudio_id ou plataforma>/<usuario_id>.<ext>` | JPG, PNG, GIF, WEBP | 5 MB |

Os dois buckets são privados, e o app abre os arquivos por URLs assinadas de 5 minutos.
