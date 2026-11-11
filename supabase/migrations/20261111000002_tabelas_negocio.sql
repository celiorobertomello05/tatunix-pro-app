-- =============================================================================
-- Tatunix Pro — tabelas de negócio com RLS por estúdio.
--
-- Equivalente às migrations V4 a V12, V16 a V18 e V20 da versão Java, com as
-- regras de permissão de SecurityConfig, AgendamentoController e OrcamentoService.
--
-- Toda tabela: estudio_id fixado pelo trigger private.fixar_estudio_id(),
-- RLS ligado, grants mínimos e exclusão lógica (ativo = false) onde havia no Java.
-- =============================================================================

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

-- -----------------------------------------------------------------------------
-- Tatuador (V6, V7)
-- -----------------------------------------------------------------------------
create table public.tatuador (
  id                  uuid primary key default gen_random_uuid(),
  estudio_id          uuid not null references public.estudio (id),
  usuario_id          uuid unique references public.perfil_usuario (id),
  nome                text not null check (length(trim(nome)) between 1 and 150),
  -- CPF cifrado em repouso (ver migration de segurança); nunca em texto.
  cpf_cifrado         bytea,
  data_nascimento     date,
  telefone            text check (telefone is null or length(telefone) <= 20),
  whatsapp            text check (whatsapp is null or length(whatsapp) <= 20),
  email               text check (email is null or length(email) <= 150),
  instagram           text check (instagram is null or length(instagram) <= 50),
  especialidade       text check (especialidade is null or length(especialidade) <= 100),
  percentual_comissao numeric(5, 2) check (percentual_comissao is null or percentual_comissao between 0 and 100),
  chave_pix           text check (chave_pix is null or length(chave_pix) <= 150),
  cor_agenda          text check (cor_agenda is null or cor_agenda ~ '^#[0-9A-Fa-f]{6}$'),
  data_contratacao    date,
  observacoes         text check (observacoes is null or length(observacoes) <= 500),
  ativo               boolean not null default true,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now()
);
create index tatuador_estudio_idx on public.tatuador (estudio_id) where ativo;

/** Cadastro de tatuador do usuário logado (nulo para quem não é tatuador). */
create or replace function private.tatuador_atual()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.id from public.tatuador t where t.usuario_id = auth.uid() and t.ativo;
$$;
grant execute on function private.tatuador_atual() to authenticated;

-- -----------------------------------------------------------------------------
-- Cliente (V4, V5) — só o nome é obrigatório (LGPD)
-- -----------------------------------------------------------------------------
create table public.cliente (
  id              uuid primary key default gen_random_uuid(),
  estudio_id      uuid not null references public.estudio (id),
  nome            text not null check (length(trim(nome)) between 1 and 150),
  telefone        text check (telefone is null or length(telefone) <= 20),
  email           text check (email is null or length(email) <= 150),
  data_nascimento date,
  observacoes     text check (observacoes is null or length(observacoes) <= 500),
  -- CPF e RG cifrados; cpf_hash permite buscar por CPF sem decifrar.
  cpf_cifrado     bytea,
  rg_cifrado      bytea,
  cpf_hash        text,
  instagram       text check (instagram is null or length(instagram) <= 50),
  cep             text check (cep is null or length(cep) <= 9),
  logradouro      text check (logradouro is null or length(logradouro) <= 150),
  numero          text check (numero is null or length(numero) <= 10),
  complemento     text check (complemento is null or length(complemento) <= 100),
  bairro          text check (bairro is null or length(bairro) <= 100),
  cidade          text check (cidade is null or length(cidade) <= 100),
  estado          text check (estado is null or estado ~ '^[A-Z]{2}$'),
  ativo           boolean not null default true,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create index cliente_estudio_nome_idx on public.cliente (estudio_id, nome) where ativo;
create index cliente_cpf_hash_idx on public.cliente (estudio_id, cpf_hash) where cpf_hash is not null;

-- -----------------------------------------------------------------------------
-- Agendamento (V8) — conflito de horário garantido pelo banco
-- -----------------------------------------------------------------------------
create table public.agendamento (
  id            uuid primary key default gen_random_uuid(),
  estudio_id    uuid not null references public.estudio (id),
  tatuador_id   uuid not null references public.tatuador (id),
  cliente_id    uuid not null references public.cliente (id),
  inicio        timestamptz not null,
  fim           timestamptz not null,
  status        text not null default 'AGENDADO' check (status in ('AGENDADO', 'CONCLUIDO', 'CANCELADO', 'FALTOU')),
  valor         numeric(10, 2) check (valor is null or valor >= 0),
  descricao     text check (descricao is null or length(descricao) <= 500),
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint agendamento_fim_depois_do_inicio check (fim > inicio),
  -- Mesmo tatuador não pode ter duas sessões AGENDADAS sobrepostas (sem corrida entre requisições).
  constraint agendamento_sem_conflito exclude using gist (
    tatuador_id with =,
    tstzrange(inicio, fim, '[)') with &&
  ) where (ativo and status = 'AGENDADO')
);
create index agendamento_estudio_inicio_idx on public.agendamento (estudio_id, inicio) where ativo;
create index agendamento_cliente_idx on public.agendamento (cliente_id);

-- -----------------------------------------------------------------------------
-- Orçamento (V16, V23, V25) — escrita só pelas RPCs de fluxo
-- -----------------------------------------------------------------------------
create table public.orcamento (
  id                  uuid primary key default gen_random_uuid(),
  estudio_id          uuid not null references public.estudio (id),
  tatuador_id         uuid not null references public.tatuador (id),
  cliente_nome        text not null check (length(trim(cliente_nome)) between 1 and 150),
  descricao           text not null check (length(trim(descricao)) between 1 and 500),
  local_corpo         text check (local_corpo is null or length(local_corpo) <= 100),
  largura_cm          numeric(6, 2) check (largura_cm is null or largura_cm > 0),
  altura_cm           numeric(6, 2) check (altura_cm is null or altura_cm > 0),
  valor_proposto      numeric(10, 2) check (valor_proposto is null or valor_proposto >= 0),
  prazo_estimado      text not null check (length(trim(prazo_estimado)) between 1 and 100),
  observacao_tatuador text check (observacao_tatuador is null or length(observacao_tatuador) <= 2000),
  status              text not null default 'PENDENTE'
                        check (status in ('PENDENTE', 'CONTRAPROPOSTA', 'APROVADO', 'NEGADO', 'CANCELADO')),
  obs_contraproposta  text check (obs_contraproposta is null or length(obs_contraproposta) <= 2000),
  criado_em           timestamptz not null default now(),
  respondido_em       timestamptz
);
create index orcamento_estudio_idx on public.orcamento (estudio_id, criado_em desc);
create index orcamento_tatuador_idx on public.orcamento (tatuador_id, criado_em desc);

-- -----------------------------------------------------------------------------
-- Movimentação de caixa (V9)
-- -----------------------------------------------------------------------------
create table public.movimentacao (
  id              uuid primary key default gen_random_uuid(),
  estudio_id      uuid not null references public.estudio (id),
  tipo            text not null check (tipo in ('ENTRADA', 'SAIDA')),
  descricao       text not null check (length(trim(descricao)) between 1 and 255),
  valor           numeric(10, 2) not null check (valor > 0),
  forma_pagamento text check (forma_pagamento in ('PIX', 'CARTAO', 'DINHEIRO', 'OUTRO')),
  data            date not null,
  ativo           boolean not null default true,
  criado_em       timestamptz not null default now()
);
create index movimentacao_estudio_data_idx on public.movimentacao (estudio_id, data) where ativo;

-- -----------------------------------------------------------------------------
-- Anexo (V10, V12, V17) — arquivo no Storage privado, pertence a UM dono
-- -----------------------------------------------------------------------------
create table public.anexo (
  id             uuid primary key default gen_random_uuid(),
  estudio_id     uuid not null references public.estudio (id),
  agendamento_id uuid references public.agendamento (id),
  cliente_id     uuid references public.cliente (id),
  orcamento_id   uuid references public.orcamento (id),
  tipo           text not null default 'OUTRO' check (tipo in ('REFERENCIA', 'RESULTADO', 'TERMO', 'OUTRO')),
  nome_original  text not null check (length(nome_original) between 1 and 255),
  caminho        text not null unique check (length(caminho) <= 500),
  content_type   text check (content_type ~ '^(image/(jpeg|png|gif|webp)|application/pdf)$'),
  tamanho        bigint check (tamanho between 1 and 10485760),
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now(),
  constraint anexo_um_dono check (num_nonnulls(agendamento_id, cliente_id, orcamento_id) = 1)
);

-- -----------------------------------------------------------------------------
-- Estoque (V11)
-- -----------------------------------------------------------------------------
create table public.item_estoque (
  id             uuid primary key default gen_random_uuid(),
  estudio_id     uuid not null references public.estudio (id),
  nome           text not null check (length(trim(nome)) between 1 and 255),
  categoria      text check (categoria is null or length(categoria) <= 100),
  quantidade     integer not null check (quantidade >= 0),
  unidade        text check (unidade is null or length(unidade) <= 20),
  estoque_minimo integer not null default 0 check (estoque_minimo >= 0),
  preco_custo    numeric(10, 2) check (preco_custo is null or preco_custo >= 0),
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Avaliação (V20) — uma por sessão concluída, nota 1 a 5
-- -----------------------------------------------------------------------------
create table public.avaliacao (
  id             uuid primary key default gen_random_uuid(),
  estudio_id     uuid not null references public.estudio (id),
  agendamento_id uuid not null unique references public.agendamento (id),
  nota           integer not null check (nota between 1 and 5),
  comentario     text check (comentario is null or length(comentario) <= 500),
  criado_em      timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Notificação (V18) — criada só pelo servidor
-- -----------------------------------------------------------------------------
create table public.notificacao (
  id                      uuid primary key default gen_random_uuid(),
  usuario_destinatario_id uuid not null references public.perfil_usuario (id) on delete cascade,
  tipo                    text not null check (length(tipo) <= 40),
  mensagem                text not null check (length(mensagem) <= 300),
  referencia_id           uuid,
  referencia_tipo         text check (referencia_tipo in ('ORCAMENTO', 'AGENDAMENTO')),
  lida                    boolean not null default false,
  criado_em               timestamptz not null default now()
);
create index notificacao_destinatario_idx on public.notificacao (usuario_destinatario_id, lida, criado_em desc);

-- -----------------------------------------------------------------------------
-- Triggers: estúdio fixo, atualizado_em, consistência entre tabelas
-- -----------------------------------------------------------------------------
create trigger tatuador_estudio before insert or update on public.tatuador
  for each row execute function private.fixar_estudio_id();
create trigger cliente_estudio before insert or update on public.cliente
  for each row execute function private.fixar_estudio_id();
create trigger agendamento_estudio before insert or update on public.agendamento
  for each row execute function private.fixar_estudio_id();
create trigger movimentacao_estudio before insert or update on public.movimentacao
  for each row execute function private.fixar_estudio_id();
create trigger anexo_estudio before insert or update on public.anexo
  for each row execute function private.fixar_estudio_id();
create trigger item_estoque_estudio before insert or update on public.item_estoque
  for each row execute function private.fixar_estudio_id();
create trigger avaliacao_estudio before insert or update on public.avaliacao
  for each row execute function private.fixar_estudio_id();

create trigger tatuador_atualizado_em before update on public.tatuador
  for each row execute function private.tocar_atualizado_em();
create trigger cliente_atualizado_em before update on public.cliente
  for each row execute function private.tocar_atualizado_em();
create trigger agendamento_atualizado_em before update on public.agendamento
  for each row execute function private.tocar_atualizado_em();

/** Tatuador e cliente do agendamento precisam ser do mesmo estúdio (o Java devolvia 404). */
create or replace function private.validar_agendamento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.tatuador t where t.id = new.tatuador_id and t.estudio_id = new.estudio_id and t.ativo) then
    raise exception 'REGRA: tatuador não encontrado.' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.cliente c where c.id = new.cliente_id and c.estudio_id = new.estudio_id) then
    raise exception 'REGRA: cliente não encontrado.' using errcode = 'P0002';
  end if;
  return new;
end;
$$;
create trigger agendamento_validar before insert or update on public.agendamento
  for each row execute function private.validar_agendamento();

/** O dono do anexo precisa ser do mesmo estúdio. */
create or replace function private.validar_anexo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.agendamento_id is not null and not exists (
        select 1 from public.agendamento a where a.id = new.agendamento_id and a.estudio_id = new.estudio_id))
     or (new.cliente_id is not null and not exists (
        select 1 from public.cliente c where c.id = new.cliente_id and c.estudio_id = new.estudio_id))
     or (new.orcamento_id is not null and not exists (
        select 1 from public.orcamento o where o.id = new.orcamento_id and o.estudio_id = new.estudio_id)) then
    raise exception 'REGRA: registro do anexo não encontrado.' using errcode = 'P0002';
  end if;
  -- O arquivo tem de estar na pasta do próprio estúdio no Storage.
  if split_part(new.caminho, '/', 1) <> new.estudio_id::text then
    raise exception 'REGRA: caminho de arquivo inválido.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger anexo_validar before insert or update on public.anexo
  for each row execute function private.validar_anexo();

/** Avaliação só de sessão concluída do mesmo estúdio. */
create or replace function private.validar_avaliacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.agendamento a
     where a.id = new.agendamento_id and a.estudio_id = new.estudio_id and a.ativo and a.status = 'CONCLUIDO'
  ) then
    raise exception 'REGRA: só é possível avaliar uma sessão concluída.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger avaliacao_validar before insert or update on public.avaliacao
  for each row execute function private.validar_avaliacao();

-- -----------------------------------------------------------------------------
-- Anexo: quem pode ver/enviar (usado no RLS da tabela e do Storage)
-- -----------------------------------------------------------------------------
create or replace function private.pode_acessar_anexo(
  p_estudio_id uuid, p_agendamento_id uuid, p_cliente_id uuid, p_orcamento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.eh_admin_do(p_estudio_id)
      or (
        private.eh_do_estudio(p_estudio_id)
        and private.perfil_atual() = 'TATUADOR'
        and (
          p_cliente_id is not null
          or exists (select 1 from public.agendamento a
                      where a.id = p_agendamento_id and a.tatuador_id = private.tatuador_atual())
          or exists (select 1 from public.orcamento o
                      where o.id = p_orcamento_id and o.tatuador_id = private.tatuador_atual())
        )
      );
$$;
grant execute on function private.pode_acessar_anexo(uuid, uuid, uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- RLS e grants
-- -----------------------------------------------------------------------------
alter table public.tatuador enable row level security;
alter table public.cliente enable row level security;
alter table public.agendamento enable row level security;
alter table public.orcamento enable row level security;
alter table public.movimentacao enable row level security;
alter table public.anexo enable row level security;
alter table public.item_estoque enable row level security;
alter table public.avaliacao enable row level security;
alter table public.notificacao enable row level security;

revoke all on public.tatuador, public.cliente, public.agendamento, public.orcamento, public.movimentacao,
  public.anexo, public.item_estoque, public.avaliacao, public.notificacao from anon, authenticated;

-- Colunas cifradas não são lidas nem gravadas direto: só pelas RPCs de documentos.
grant select (id, estudio_id, usuario_id, nome, data_nascimento, telefone, whatsapp, email, instagram, especialidade,
              percentual_comissao, chave_pix, cor_agenda, data_contratacao, observacoes, ativo, criado_em, atualizado_em)
  on public.tatuador to authenticated;
grant insert (nome, data_nascimento, telefone, whatsapp, email, instagram, especialidade, percentual_comissao,
              chave_pix, cor_agenda, data_contratacao, observacoes)
  on public.tatuador to authenticated;
grant update (nome, data_nascimento, telefone, whatsapp, email, instagram, especialidade, percentual_comissao,
              chave_pix, cor_agenda, data_contratacao, observacoes)
  on public.tatuador to authenticated;

grant select (id, estudio_id, nome, telefone, email, data_nascimento, observacoes, instagram, cep, logradouro, numero,
              complemento, bairro, cidade, estado, ativo, criado_em, atualizado_em)
  on public.cliente to authenticated;
grant insert (nome, telefone, email, data_nascimento, observacoes, instagram, cep, logradouro, numero, complemento,
              bairro, cidade, estado)
  on public.cliente to authenticated;
grant update (nome, telefone, email, data_nascimento, observacoes, instagram, cep, logradouro, numero, complemento,
              bairro, cidade, estado)
  on public.cliente to authenticated;

grant select on public.agendamento to authenticated;
grant insert (tatuador_id, cliente_id, inicio, fim, valor, descricao) on public.agendamento to authenticated;
grant update (tatuador_id, cliente_id, inicio, fim, status, valor, descricao, ativo) on public.agendamento to authenticated;

grant select on public.orcamento to authenticated;

grant select on public.movimentacao to authenticated;
grant insert (tipo, descricao, valor, forma_pagamento, data) on public.movimentacao to authenticated;
grant update (ativo) on public.movimentacao to authenticated;

grant select on public.anexo to authenticated;
grant insert (agendamento_id, cliente_id, orcamento_id, tipo, nome_original, caminho, content_type, tamanho)
  on public.anexo to authenticated;
grant update (ativo) on public.anexo to authenticated;

grant select on public.item_estoque to authenticated;
grant insert (nome, categoria, quantidade, unidade, estoque_minimo, preco_custo) on public.item_estoque to authenticated;
grant update (nome, categoria, quantidade, unidade, estoque_minimo, preco_custo, ativo) on public.item_estoque to authenticated;

grant select on public.avaliacao to authenticated;
grant insert (agendamento_id, nota, comentario) on public.avaliacao to authenticated;
grant delete on public.avaliacao to authenticated;

grant select on public.notificacao to authenticated;
grant update (lida) on public.notificacao to authenticated;

-- Tatuador: ADMIN gerencia; TATUADOR vê só o próprio cadastro (comissão e PIX são sensíveis).
create policy tatuador_select on public.tatuador for select to authenticated
  using (private.eh_admin_do(estudio_id) or (private.eh_do_estudio(estudio_id) and usuario_id = auth.uid()));
create policy tatuador_insert on public.tatuador for insert to authenticated
  with check (private.eh_admin_do(estudio_id));
create policy tatuador_update on public.tatuador for update to authenticated
  using (private.eh_admin_do(estudio_id)) with check (private.eh_admin_do(estudio_id));

-- Cliente: ADMIN e TATUADOR do estúdio (como na versão Java). Exclusão = RPC que anonimiza.
create policy cliente_select on public.cliente for select to authenticated
  using (private.eh_do_estudio(estudio_id));
create policy cliente_insert on public.cliente for insert to authenticated
  with check (private.eh_do_estudio(estudio_id));
create policy cliente_update on public.cliente for update to authenticated
  using (private.eh_do_estudio(estudio_id) and ativo) with check (private.eh_do_estudio(estudio_id));

-- Agendamento: ADMIN vê e mexe em tudo do estúdio; TATUADOR só na própria agenda.
create policy agendamento_select on public.agendamento for select to authenticated
  using (private.eh_admin_do(estudio_id)
         or (private.eh_do_estudio(estudio_id) and tatuador_id = private.tatuador_atual()));
create policy agendamento_insert on public.agendamento for insert to authenticated
  with check (private.eh_admin_do(estudio_id)
              or (private.eh_do_estudio(estudio_id) and tatuador_id = private.tatuador_atual()));
create policy agendamento_update on public.agendamento for update to authenticated
  using (private.eh_admin_do(estudio_id)
         or (private.eh_do_estudio(estudio_id) and tatuador_id = private.tatuador_atual()))
  with check (private.eh_admin_do(estudio_id)
              or (private.eh_do_estudio(estudio_id) and tatuador_id = private.tatuador_atual()));

-- Orçamento: leitura; escrita só pelas RPCs.
create policy orcamento_select on public.orcamento for select to authenticated
  using (private.eh_admin_do(estudio_id)
         or (private.eh_do_estudio(estudio_id) and tatuador_id = private.tatuador_atual()));

-- Caixa e estoque: só ADMIN.
create policy movimentacao_admin on public.movimentacao for all to authenticated
  using (private.eh_admin_do(estudio_id)) with check (private.eh_admin_do(estudio_id));
create policy item_estoque_admin on public.item_estoque for all to authenticated
  using (private.eh_admin_do(estudio_id)) with check (private.eh_admin_do(estudio_id));

-- Anexo: regra em private.pode_acessar_anexo; anexo de orçamento só enquanto editável (checado na RPC de upload futura).
create policy anexo_select on public.anexo for select to authenticated
  using (private.pode_acessar_anexo(estudio_id, agendamento_id, cliente_id, orcamento_id));
create policy anexo_insert on public.anexo for insert to authenticated
  with check (private.pode_acessar_anexo(estudio_id, agendamento_id, cliente_id, orcamento_id));
create policy anexo_update on public.anexo for update to authenticated
  using (private.pode_acessar_anexo(estudio_id, agendamento_id, cliente_id, orcamento_id))
  with check (private.pode_acessar_anexo(estudio_id, agendamento_id, cliente_id, orcamento_id));

-- Avaliação: ADMIN registra/remove; TATUADOR vê as das próprias sessões.
create policy avaliacao_select on public.avaliacao for select to authenticated
  using (private.eh_admin_do(estudio_id)
         or (private.eh_do_estudio(estudio_id) and exists (
               select 1 from public.agendamento a
                where a.id = agendamento_id and a.tatuador_id = private.tatuador_atual())));
create policy avaliacao_insert on public.avaliacao for insert to authenticated
  with check (private.eh_admin_do(estudio_id));
create policy avaliacao_delete on public.avaliacao for delete to authenticated
  using (private.eh_admin_do(estudio_id));

-- Notificação: cada um só as próprias.
create policy notificacao_select on public.notificacao for select to authenticated
  using (usuario_destinatario_id = auth.uid() and private.acesso_liberado());
create policy notificacao_update on public.notificacao for update to authenticated
  using (usuario_destinatario_id = auth.uid() and private.acesso_liberado())
  with check (usuario_destinatario_id = auth.uid());
