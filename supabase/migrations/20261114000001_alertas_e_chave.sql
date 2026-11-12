-- =============================================================================
-- Tatunix Pro — pendências operacionais de segurança:
--   1. alertas automáticos a partir do log de auditoria (pg_cron a cada 15 min);
--   2. rotação da chave de CPF/RG (recifra tudo numa transação).
-- =============================================================================

create extension if not exists pg_cron;

-- -----------------------------------------------------------------------------
-- 1. Alertas
-- -----------------------------------------------------------------------------
create table public.alerta_seguranca (
  id          bigint generated always as identity primary key,
  criado_em   timestamptz not null default now(),
  regra       text not null,
  gravidade   text not null check (gravidade in ('INFO', 'ATENCAO', 'CRITICO')),
  descricao   text not null check (length(descricao) <= 500),
  estudio_id  uuid,
  usuario_id  uuid,
  resolvido   boolean not null default false,
  resolvido_em timestamptz
);
create index alerta_seguranca_abertos_idx on public.alerta_seguranca (resolvido, criado_em desc);

alter table public.alerta_seguranca enable row level security;
revoke all on public.alerta_seguranca from anon, authenticated;
grant select on public.alerta_seguranca to authenticated;
grant update (resolvido, resolvido_em) on public.alerta_seguranca to authenticated;

-- Só o SUPER_ADMIN (com MFA) vê e resolve alertas.
create policy alerta_seguranca_select on public.alerta_seguranca for select to authenticated
  using (private.eh_super_admin());
create policy alerta_seguranca_update on public.alerta_seguranca for update to authenticated
  using (private.eh_super_admin()) with check (private.eh_super_admin());

/** Cria o alerta se não houver um igual (mesma regra e usuário/estúdio) aberto na última hora. */
create or replace function private.abrir_alerta(
  p_regra text, p_gravidade text, p_descricao text, p_estudio uuid, p_usuario uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.alerta_seguranca (regra, gravidade, descricao, estudio_id, usuario_id)
  select p_regra, p_gravidade, left(p_descricao, 500), p_estudio, p_usuario
   where not exists (
     select 1 from public.alerta_seguranca a
      where a.regra = p_regra
        and a.estudio_id is not distinct from p_estudio
        and a.usuario_id is not distinct from p_usuario
        and a.criado_em > now() - interval '1 hour'
   );
$$;

/**
 * Regras (janela de 1 hora, pelo log de auditoria):
 *   * muitas leituras de CPF/RG por um usuário (> 30)      — possível coleta de dados pessoais;
 *   * muitas redefinições de senha num estúdio (> 5)        — possível tomada de contas;
 *   * muitas exclusões/anonimizações de clientes (> 10)     — possível sabotagem;
 *   * muitas desativações de tatuador num estúdio (> 3);
 *   * licenças que vencem em até 3 dias (informativo, 1 vez por dia).
 */
create or replace function private.verificar_alertas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_antes integer;
begin
  select count(*) into v_antes from public.alerta_seguranca;

  for r in
    select usuario_id, estudio_id, count(*) as n from public.log_auditoria
     where acao = 'VER_DOCUMENTOS' and criado_em > now() - interval '1 hour'
     group by usuario_id, estudio_id having count(*) > 30
  loop
    perform private.abrir_alerta('LEITURA_EM_MASSA_DE_DOCUMENTOS', 'CRITICO',
      r.n || ' leituras de CPF/RG por um mesmo usuário na última hora.', r.estudio_id, r.usuario_id);
  end loop;

  for r in
    select estudio_id, count(*) as n from public.log_auditoria
     where acao = 'RESETAR_SENHA' and criado_em > now() - interval '1 hour'
     group by estudio_id having count(*) > 5
  loop
    perform private.abrir_alerta('MUITAS_REDEFINICOES_DE_SENHA', 'ATENCAO',
      r.n || ' redefinições de senha na última hora.', r.estudio_id, null);
  end loop;

  for r in
    select usuario_id, estudio_id, count(*) as n from public.log_auditoria
     where tabela = 'cliente' and acao = 'UPDATE' and 'ativo' = any(campos) and criado_em > now() - interval '1 hour'
     group by usuario_id, estudio_id having count(*) > 10
  loop
    perform private.abrir_alerta('EXCLUSAO_EM_MASSA_DE_CLIENTES', 'CRITICO',
      r.n || ' clientes excluídos por um mesmo usuário na última hora.', r.estudio_id, r.usuario_id);
  end loop;

  for r in
    select estudio_id, count(*) as n from public.log_auditoria
     where acao = 'DESLIGAR_TATUADOR' and criado_em > now() - interval '1 hour'
     group by estudio_id having count(*) > 3
  loop
    perform private.abrir_alerta('MUITOS_TATUADORES_DESLIGADOS', 'ATENCAO',
      r.n || ' tatuadores desligados na última hora.', r.estudio_id, null);
  end loop;

  for r in
    select id, nome, data_vencimento from public.estudio
     where ativo and data_vencimento between private.hoje() and private.hoje() + 3
       and not exists (select 1 from public.alerta_seguranca a
                        where a.regra = 'LICENCA_VENCENDO' and a.estudio_id = estudio.id
                          and a.criado_em > now() - interval '1 day')
  loop
    perform private.abrir_alerta('LICENCA_VENCENDO', 'INFO',
      'A licença de ' || r.nome || ' vence em ' || to_char(r.data_vencimento, 'DD/MM/YYYY') || '.', r.id, null);
  end loop;

  return (select count(*) from public.alerta_seguranca) - v_antes;
end;
$$;
revoke all on function private.abrir_alerta(text, text, text, uuid, uuid), private.verificar_alertas()
  from public, anon, authenticated;

-- Agenda a verificação a cada 15 minutos (idempotente).
select cron.unschedule(jobid) from cron.job where jobname = 'tatunix_verificar_alertas';
select cron.schedule('tatunix_verificar_alertas', '*/15 * * * *', 'select private.verificar_alertas();');

-- -----------------------------------------------------------------------------
-- 2. Rotação da chave de CPF/RG
-- -----------------------------------------------------------------------------
/**
 * Gera uma chave nova no Vault, recifra CPF/RG de clientes e tatuadores e recalcula
 * o hash de busca, tudo numa transação: ou troca tudo, ou nada.
 * Só roda pelo SQL Editor / service_role (nunca pelo app). Devolve quantos registros recifrou.
 */
create or replace function private.rotacionar_chave_pii()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antiga text := private.chave_pii();
  v_nova text := encode(extensions.gen_random_bytes(32), 'base64');
  v_id uuid;
  v_total integer := 0;
  v_n integer;
begin
  if v_antiga is null then
    raise exception 'Chave atual não encontrada no Vault.';
  end if;
  select id into v_id from vault.secrets where name = 'tatunix_chave_pii';

  update public.cliente
     set cpf_cifrado = case when cpf_cifrado is null then null
                            else extensions.pgp_sym_encrypt(extensions.pgp_sym_decrypt(cpf_cifrado, v_antiga), v_nova, 'cipher-algo=aes256') end,
         rg_cifrado  = case when rg_cifrado is null then null
                            else extensions.pgp_sym_encrypt(extensions.pgp_sym_decrypt(rg_cifrado, v_antiga), v_nova, 'cipher-algo=aes256') end,
         cpf_hash    = case when cpf_cifrado is null then null
                            else encode(extensions.hmac(regexp_replace(extensions.pgp_sym_decrypt(cpf_cifrado, v_antiga), '\D', '', 'g'), v_nova, 'sha256'), 'hex') end
   where cpf_cifrado is not null or rg_cifrado is not null;
  get diagnostics v_n = row_count;
  v_total := v_total + v_n;

  update public.tatuador
     set cpf_cifrado = extensions.pgp_sym_encrypt(extensions.pgp_sym_decrypt(cpf_cifrado, v_antiga), v_nova, 'cipher-algo=aes256')
   where cpf_cifrado is not null;
  get diagnostics v_n = row_count;
  v_total := v_total + v_n;

  perform vault.update_secret(v_id, v_nova);
  insert into public.log_auditoria (acao, tabela, registro_id) values ('ROTACIONAR_CHAVE_PII', 'vault', v_total::text);
  return v_total;
end;
$$;
revoke all on function private.rotacionar_chave_pii() from public, anon, authenticated;
