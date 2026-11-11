-- =============================================================================
-- Tatunix Pro — pendências de segurança da versão Java, resolvidas desde o início:
--   1. CPF/RG cifrados em repouso (chave no Supabase Vault, gerada no próprio banco);
--   2. log de auditoria das ações sensíveis (escrito só por triggers);
--   3. exclusão de cliente com anonimização (LGPD), como na versão Java.
-- MFA para ADMIN/SUPER_ADMIN está em private.acesso_liberado() (migration base).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Cifra de dados pessoais
-- -----------------------------------------------------------------------------
-- A chave é aleatória e criada aqui, dentro do banco: nunca passa pelo repositório nem pelo app.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'tatunix_chave_pii') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'base64'),
      'tatunix_chave_pii',
      'Chave simétrica para CPF e RG (pgp_sym_encrypt). Não rotacionar sem recifrar os dados.'
    );
  end if;
end;
$$;

create or replace function private.chave_pii()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'tatunix_chave_pii';
$$;
-- Só funções security definer do próprio banco usam a chave.
revoke all on function private.chave_pii() from public, anon, authenticated;

create or replace function private.cifrar(p_texto text)
returns bytea
language sql
stable
security definer
set search_path = ''
as $$
  select case when nullif(trim(p_texto), '') is null then null
              else extensions.pgp_sym_encrypt(trim(p_texto), private.chave_pii(), 'cipher-algo=aes256') end;
$$;

create or replace function private.decifrar(p_cifrado bytea)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_cifrado is null then null
              else extensions.pgp_sym_decrypt(p_cifrado, private.chave_pii()) end;
$$;

/** Hash determinístico (HMAC) do CPF só com dígitos: permite buscar sem decifrar. */
create or replace function private.hash_documento(p_texto text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when nullif(regexp_replace(coalesce(p_texto, ''), '\D', '', 'g'), '') is null then null
              else encode(extensions.hmac(regexp_replace(p_texto, '\D', '', 'g'), private.chave_pii(), 'sha256'), 'hex') end;
$$;
revoke all on function private.cifrar(text), private.decifrar(bytea), private.hash_documento(text)
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Log de auditoria
-- -----------------------------------------------------------------------------
create table public.log_auditoria (
  id          bigint generated always as identity primary key,
  criado_em   timestamptz not null default now(),
  usuario_id  uuid,                 -- auth.uid() de quem agiu (nulo = servidor/migration)
  perfil      text,
  estudio_id  uuid,                 -- estúdio afetado (nulo = plataforma)
  acao        text not null,        -- INSERT, UPDATE, DELETE ou ação nomeada (ex.: VER_DOCUMENTOS)
  tabela      text not null,
  registro_id text,
  -- Só os NOMES das colunas alteradas: nada de dados pessoais em claro no log.
  campos      text[]
);
create index log_auditoria_estudio_idx on public.log_auditoria (estudio_id, criado_em desc);

alter table public.log_auditoria enable row level security;
revoke all on public.log_auditoria from anon, authenticated;
grant select on public.log_auditoria to authenticated;

create policy log_auditoria_select on public.log_auditoria for select to authenticated
  using (private.eh_super_admin() or (estudio_id is not null and private.eh_admin_do(estudio_id)));

create or replace function private.registrar_auditoria(
  p_acao text, p_tabela text, p_registro_id text, p_estudio_id uuid, p_campos text[] default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.log_auditoria (usuario_id, perfil, estudio_id, acao, tabela, registro_id, campos)
  values (auth.uid(), private.perfil_atual(), p_estudio_id, p_acao, p_tabela, p_registro_id, p_campos);
$$;
revoke all on function private.registrar_auditoria(text, text, text, uuid, text[]) from public, anon, authenticated;

create or replace function private.trigger_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_novo jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_velho jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_linha jsonb := coalesce(v_novo, v_velho);
  v_campos text[];
  v_estudio uuid;
begin
  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_campos
      from jsonb_object_keys(v_novo) k
     where v_novo -> k is distinct from v_velho -> k and k not in ('atualizado_em');
    if v_campos is null then
      return null; -- nada mudou de fato
    end if;
  end if;
  v_estudio := case when tg_table_name = 'estudio' then (v_linha ->> 'id')::uuid
                    else (v_linha ->> 'estudio_id')::uuid end;
  perform private.registrar_auditoria(tg_op, tg_table_name, v_linha ->> 'id', v_estudio, v_campos);
  return null;
end;
$$;

-- Ações sensíveis: plataforma, contas, dados pessoais, dinheiro e decisões.
create trigger auditoria after insert or update or delete on public.estudio
  for each row execute function private.trigger_auditoria();
create trigger auditoria after insert or update or delete on public.perfil_usuario
  for each row execute function private.trigger_auditoria();
create trigger auditoria after insert or update or delete on public.tatuador
  for each row execute function private.trigger_auditoria();
create trigger auditoria after insert or update or delete on public.cliente
  for each row execute function private.trigger_auditoria();
create trigger auditoria after insert or update or delete on public.orcamento
  for each row execute function private.trigger_auditoria();
create trigger auditoria after insert or update or delete on public.movimentacao
  for each row execute function private.trigger_auditoria();
create trigger auditoria after insert or update or delete on public.avaliacao
  for each row execute function private.trigger_auditoria();

-- -----------------------------------------------------------------------------
-- 3. Documentos do cliente e do tatuador (gravar cifrado / ler decifrado, com log)
-- -----------------------------------------------------------------------------
create or replace function public.cliente_definir_documentos(p_cliente_id uuid, p_cpf text, p_rg text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estudio uuid;
begin
  select c.estudio_id into v_estudio from public.cliente c where c.id = p_cliente_id and c.ativo;
  if v_estudio is null or not private.eh_do_estudio(v_estudio) then
    raise exception 'REGRA: cliente não encontrado.' using errcode = 'P0002';
  end if;
  if p_cpf is not null and length(regexp_replace(p_cpf, '\D', '', 'g')) not in (0, 11) then
    raise exception 'REGRA: CPF deve ter 11 dígitos.' using errcode = '22023';
  end if;
  if p_rg is not null and length(p_rg) > 20 then
    raise exception 'REGRA: RG muito longo.' using errcode = '22023';
  end if;
  update public.cliente
     set cpf_cifrado = private.cifrar(p_cpf),
         rg_cifrado  = private.cifrar(p_rg),
         cpf_hash    = private.hash_documento(p_cpf)
   where id = p_cliente_id;
end;
$$;

create or replace function public.cliente_documentos(p_cliente_id uuid)
returns table (cpf text, rg text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estudio uuid;
begin
  select c.estudio_id into v_estudio from public.cliente c where c.id = p_cliente_id and c.ativo;
  if v_estudio is null or not private.eh_do_estudio(v_estudio) then
    raise exception 'REGRA: cliente não encontrado.' using errcode = 'P0002';
  end if;
  perform private.registrar_auditoria('VER_DOCUMENTOS', 'cliente', p_cliente_id::text, v_estudio, null);
  return query
    select private.decifrar(c.cpf_cifrado), private.decifrar(c.rg_cifrado)
      from public.cliente c where c.id = p_cliente_id;
end;
$$;

/** Busca cliente pelo CPF sem decifrar a tabela inteira. */
create or replace function public.cliente_buscar_por_cpf(p_cpf text)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.cliente c
   where private.eh_do_estudio(c.estudio_id)
     and c.estudio_id = private.estudio_atual()
     and c.ativo
     and c.cpf_hash = private.hash_documento(p_cpf);
$$;

/** Exclusão a pedido do titular (LGPD): anonimiza; o histórico de sessões fica como "Cliente removido". */
create or replace function public.cliente_excluir(p_cliente_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estudio uuid;
begin
  select c.estudio_id into v_estudio from public.cliente c where c.id = p_cliente_id and c.ativo;
  if v_estudio is null or not private.eh_do_estudio(v_estudio) then
    raise exception 'REGRA: cliente não encontrado.' using errcode = 'P0002';
  end if;
  update public.cliente
     set nome = 'Cliente removido', telefone = null, email = null, data_nascimento = null, observacoes = null,
         cpf_cifrado = null, rg_cifrado = null, cpf_hash = null, instagram = null, cep = null, logradouro = null,
         numero = null, complemento = null, bairro = null, cidade = null, estado = null, ativo = false
   where id = p_cliente_id;
end;
$$;

create or replace function public.tatuador_definir_cpf(p_tatuador_id uuid, p_cpf text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estudio uuid;
begin
  select t.estudio_id into v_estudio from public.tatuador t where t.id = p_tatuador_id;
  if v_estudio is null or not private.eh_admin_do(v_estudio) then
    raise exception 'REGRA: tatuador não encontrado.' using errcode = 'P0002';
  end if;
  if p_cpf is not null and length(regexp_replace(p_cpf, '\D', '', 'g')) not in (0, 11) then
    raise exception 'REGRA: CPF deve ter 11 dígitos.' using errcode = '22023';
  end if;
  update public.tatuador set cpf_cifrado = private.cifrar(p_cpf) where id = p_tatuador_id;
end;
$$;

create or replace function public.tatuador_cpf(p_tatuador_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estudio uuid;
  v_usuario uuid;
begin
  select t.estudio_id, t.usuario_id into v_estudio, v_usuario from public.tatuador t where t.id = p_tatuador_id;
  if v_estudio is null or not (private.eh_admin_do(v_estudio) or (private.eh_do_estudio(v_estudio) and v_usuario = auth.uid())) then
    raise exception 'REGRA: tatuador não encontrado.' using errcode = 'P0002';
  end if;
  perform private.registrar_auditoria('VER_DOCUMENTOS', 'tatuador', p_tatuador_id::text, v_estudio, null);
  return (select private.decifrar(t.cpf_cifrado) from public.tatuador t where t.id = p_tatuador_id);
end;
$$;

revoke all on function public.cliente_definir_documentos(uuid, text, text), public.cliente_documentos(uuid),
  public.cliente_buscar_por_cpf(text), public.cliente_excluir(uuid),
  public.tatuador_definir_cpf(uuid, text), public.tatuador_cpf(uuid) from public, anon;
grant execute on function public.cliente_definir_documentos(uuid, text, text), public.cliente_documentos(uuid),
  public.cliente_buscar_por_cpf(text), public.cliente_excluir(uuid),
  public.tatuador_definir_cpf(uuid, text), public.tatuador_cpf(uuid) to authenticated;
