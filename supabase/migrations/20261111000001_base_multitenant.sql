-- =============================================================================
-- Tatunix Pro — base multi-tenant: estúdio, perfil do usuário e funções de acesso.
--
-- Equivalente às migrations V1, V2, V3, V13, V14, V15 e V19 da versão Java, mais
-- as regras de config/Acesso.java e UsuarioDetails.motivoDoBloqueio().
--
-- Princípios:
--   * o estúdio SEMPRE vem do usuário logado (auth.uid()), nunca do app;
--   * usuário desativado, estúdio inativo ou licença vencida perdem o acesso na hora;
--   * ADMIN e SUPER_ADMIN só acessam dados com MFA (sessão aal2);
--   * registro de outro estúdio "não existe" para quem consulta (RLS filtra a linha).
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists btree_gist with schema extensions;

-- Funções internas ficam fora do schema exposto pela API (public).
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Estúdio (tenant) e licença
-- -----------------------------------------------------------------------------
create table public.estudio (
  id                uuid primary key default gen_random_uuid(),
  nome              text not null check (length(trim(nome)) between 1 and 150),
  email             text check (email is null or length(email) <= 150),
  telefone          text check (telefone is null or length(telefone) <= 20),
  ativo             boolean not null default true,
  -- Periodicidade da cobrança (coluna "plano" na versão Java).
  periodicidade     text check (periodicidade in ('MENSAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL')),
  tier              text not null default 'PRO' check (tier in ('STARTER', 'PRO', 'PREMIUM')),
  data_inicio       date,
  data_vencimento   date,
  limite_tatuadores integer not null default 3 check (limite_tatuadores between 0 and 999),
  -- Metas do mês: nulo = "sem meta" (não mostra barra de progresso).
  meta_faturamento  numeric(10, 2) check (meta_faturamento is null or meta_faturamento >= 0),
  meta_liquido      numeric(10, 2) check (meta_liquido is null or meta_liquido >= 0),
  meta_sessoes      integer check (meta_sessoes is null or meta_sessoes >= 0),
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);

comment on table public.estudio is 'Estúdio cliente da plataforma (tenant). Alterado só pelo SUPER_ADMIN, exceto dados de contato e metas.';

-- -----------------------------------------------------------------------------
-- Perfil do usuário (e-mail e senha ficam no Supabase Auth)
-- -----------------------------------------------------------------------------
create table public.perfil_usuario (
  id            uuid primary key references auth.users (id) on delete cascade,
  estudio_id    uuid references public.estudio (id),
  nome          text not null check (length(trim(nome)) between 1 and 150),
  perfil        text not null check (perfil in ('SUPER_ADMIN', 'ADMIN', 'TATUADOR')),
  ativo         boolean not null default true,
  foto_path     text check (foto_path is null or length(foto_path) <= 300),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  -- SUPER_ADMIN não tem estúdio; os outros perfis sempre têm.
  constraint perfil_usuario_estudio_por_perfil
    check ((perfil = 'SUPER_ADMIN') = (estudio_id is null))
);

create index perfil_usuario_estudio_idx on public.perfil_usuario (estudio_id, perfil);

comment on table public.perfil_usuario is 'Perfil e estúdio de cada conta do Supabase Auth. Criado só pelo servidor (Edge Function / SQL), nunca pelo app.';

-- -----------------------------------------------------------------------------
-- Funções de acesso usadas pelas policies (security definer: leem perfil_usuario
-- sem recursão de RLS). search_path vazio evita sequestro de objetos.
-- -----------------------------------------------------------------------------
create or replace function private.hoje()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

create or replace function private.perfil_atual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.perfil from public.perfil_usuario p where p.id = auth.uid();
$$;

create or replace function private.estudio_atual()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.estudio_id from public.perfil_usuario p where p.id = auth.uid();
$$;

/** Motivo do bloqueio da conta logada, ou nulo se o acesso está liberado (sem considerar MFA). */
create or replace function private.motivo_bloqueio()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.id is null then 'Conta sem perfil no Tatunix Pro. Fale com o administrador.'
    when not p.ativo then 'Acesso bloqueado: usuário desativado.'
    when e.id is not null and not e.ativo then 'Acesso bloqueado: o estúdio está inativo. Entre em contato com o suporte.'
    when e.data_vencimento is not null and e.data_vencimento < private.hoje()
      then 'Acesso bloqueado: a licença venceu em ' || to_char(e.data_vencimento, 'DD/MM/YYYY') || '. Renove para continuar.'
    else null
  end
  from (select auth.uid() as uid) u
  left join public.perfil_usuario p on p.id = u.uid
  left join public.estudio e on e.id = p.estudio_id;
$$;

/** ADMIN e SUPER_ADMIN precisam de sessão com segundo fator (aal2). */
create or replace function private.mfa_exigido()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(private.perfil_atual() in ('ADMIN', 'SUPER_ADMIN'), false);
$$;

create or replace function private.mfa_ok()
returns boolean
language sql
stable
set search_path = ''
as $$
  select not private.mfa_exigido() or coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

/** Base de TODAS as policies: conta liberada agora e MFA cumprido quando exigido. */
create or replace function private.acesso_liberado()
returns boolean
language sql
stable
set search_path = ''
as $$
  select auth.uid() is not null and private.motivo_bloqueio() is null and private.mfa_ok();
$$;

create or replace function private.eh_super_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.acesso_liberado() and private.perfil_atual() = 'SUPER_ADMIN';
$$;

create or replace function private.eh_admin_do(p_estudio_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.acesso_liberado()
     and private.perfil_atual() = 'ADMIN'
     and p_estudio_id = private.estudio_atual();
$$;

/** Qualquer usuário liberado (ADMIN ou TATUADOR) do estúdio informado. */
create or replace function private.eh_do_estudio(p_estudio_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.acesso_liberado()
     and private.perfil_atual() in ('ADMIN', 'TATUADOR')
     and p_estudio_id = private.estudio_atual();
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Triggers genéricos
-- -----------------------------------------------------------------------------
create or replace function private.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

/**
 * Fixa o estúdio do registro: no insert feito pelo app vem do usuário logado
 * (ignora o que foi enviado); no update nunca muda. Chamadas sem usuário
 * (service_role, migrations) mantêm o valor informado.
 */
create or replace function private.fixar_estudio_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.estudio_id := private.estudio_atual();
    end if;
    if new.estudio_id is null then
      raise exception 'REGRA: esta área é exclusiva de usuários de um estúdio.' using errcode = '42501';
    end if;
  else
    new.estudio_id := old.estudio_id;
  end if;
  return new;
end;
$$;

create trigger estudio_atualizado_em before update on public.estudio
  for each row execute function private.tocar_atualizado_em();
create trigger perfil_usuario_atualizado_em before update on public.perfil_usuario
  for each row execute function private.tocar_atualizado_em();

/** ADMIN só altera contato e metas do próprio estúdio; plano, licença e status são do SUPER_ADMIN. */
create or replace function private.proteger_campos_estudio()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and not private.eh_super_admin() then
    if new.ativo is distinct from old.ativo
       or new.periodicidade is distinct from old.periodicidade
       or new.tier is distinct from old.tier
       or new.data_inicio is distinct from old.data_inicio
       or new.data_vencimento is distinct from old.data_vencimento
       or new.limite_tatuadores is distinct from old.limite_tatuadores then
      raise exception 'REGRA: só o suporte da plataforma altera plano, licença e status do estúdio.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger estudio_proteger_campos before update on public.estudio
  for each row execute function private.proteger_campos_estudio();

/** O usuário só muda o próprio nome e foto; perfil, estúdio e status são do servidor. */
create or replace function private.proteger_campos_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and not private.eh_super_admin() then
    if new.perfil is distinct from old.perfil
       or new.estudio_id is distinct from old.estudio_id
       or new.ativo is distinct from old.ativo then
      raise exception 'REGRA: você não pode alterar perfil, estúdio ou status da conta.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger perfil_usuario_proteger_campos before update on public.perfil_usuario
  for each row execute function private.proteger_campos_perfil();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.estudio enable row level security;
alter table public.perfil_usuario enable row level security;

revoke all on public.estudio, public.perfil_usuario from anon, authenticated;
grant select, insert, update on public.estudio to authenticated;
grant select on public.perfil_usuario to authenticated;
grant update (nome, foto_path) on public.perfil_usuario to authenticated;

create policy estudio_select on public.estudio for select to authenticated
  using (private.eh_super_admin() or private.eh_do_estudio(id));
create policy estudio_insert on public.estudio for insert to authenticated
  with check (private.eh_super_admin());
create policy estudio_update on public.estudio for update to authenticated
  using (private.eh_super_admin() or private.eh_admin_do(id))
  with check (private.eh_super_admin() or private.eh_admin_do(id));

-- Usuários do mesmo estúdio se enxergam (nome e foto na agenda e no ranking).
create policy perfil_usuario_select on public.perfil_usuario for select to authenticated
  using (
    id = auth.uid()
    or private.eh_super_admin()
    or (estudio_id is not null and private.eh_do_estudio(estudio_id))
  );
create policy perfil_usuario_update_proprio on public.perfil_usuario for update to authenticated
  using (id = auth.uid() and private.acesso_liberado())
  with check (id = auth.uid());

-- -----------------------------------------------------------------------------
-- RPC usada pelo app logo após o login (funciona mesmo sem MFA, para orientar a tela).
-- -----------------------------------------------------------------------------
create or replace function public.meu_acesso()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'usuario_id', p.id,
    'nome', p.nome,
    'perfil', p.perfil,
    'foto_path', p.foto_path,
    'estudio_id', e.id,
    'estudio_nome', e.nome,
    'tier', e.tier,
    'data_vencimento', e.data_vencimento,
    'motivo_bloqueio', private.motivo_bloqueio(),
    'mfa_exigido', private.mfa_exigido(),
    'mfa_ok', private.mfa_ok()
  )
  from (select auth.uid() as uid) u
  left join public.perfil_usuario p on p.id = u.uid
  left join public.estudio e on e.id = p.estudio_id
  where u.uid is not null;
$$;

revoke all on function public.meu_acesso() from public, anon;
grant execute on function public.meu_acesso() to authenticated;
