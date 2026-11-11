-- =============================================================================
-- Tatunix Pro — fluxos de negócio no servidor:
--   * orçamento (tatuador envia, estúdio decide) — Orcamento.java + OrcamentoService.java;
--   * notificações da agenda — AgendamentoController.java;
--   * limite de tatuadores do plano — TatuadorController.java;
--   * licença (renovar) — AdminEstudioController.java;
--   * resumo financeiro do mês (comissão) — FinanceiroController.java.
-- Mensagens de regra começam com "REGRA:" para o app mostrar o texto ao usuário.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Notificações (criadas só aqui, nunca pelo app)
-- -----------------------------------------------------------------------------
create or replace function private.notificar_usuario(
  p_usuario_id uuid, p_tipo text, p_mensagem text, p_ref_id uuid, p_ref_tipo text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notificacao (usuario_destinatario_id, tipo, mensagem, referencia_id, referencia_tipo)
  select p_usuario_id, p_tipo, left(p_mensagem, 300), p_ref_id, p_ref_tipo
   where p_usuario_id is not null;
$$;

create or replace function private.notificar_admins(
  p_estudio_id uuid, p_tipo text, p_mensagem text, p_ref_id uuid, p_ref_tipo text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notificacao (usuario_destinatario_id, tipo, mensagem, referencia_id, referencia_tipo)
  select p.id, p_tipo, left(p_mensagem, 300), p_ref_id, p_ref_tipo
    from public.perfil_usuario p
   where p.estudio_id = p_estudio_id and p.perfil = 'ADMIN' and p.ativo;
$$;
revoke all on function private.notificar_usuario(uuid, text, text, uuid, text),
  private.notificar_admins(uuid, text, text, uuid, text) from public, anon, authenticated;

create or replace function private.data_hora_br(p timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(p at time zone 'America/Sao_Paulo', 'DD/MM/YYYY "às" HH24:MI');
$$;

-- -----------------------------------------------------------------------------
-- Orçamento
--   PENDENTE ──aprovar──> APROVADO
--   PENDENTE ──negar────> NEGADO
--   PENDENTE ──revisão──> CONTRAPROPOSTA ──reenviar──> PENDENTE
--   PENDENTE | CONTRAPROPOSTA ──cancelar──> CANCELADO
-- -----------------------------------------------------------------------------
create or replace function private.exigir_tatuador()
returns public.tatuador
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.tatuador;
begin
  if not private.acesso_liberado() or private.perfil_atual() <> 'TATUADOR' then
    raise exception 'REGRA: apenas tatuadores podem acessar esta área.' using errcode = '42501';
  end if;
  select * into v from public.tatuador t where t.usuario_id = auth.uid() and t.ativo;
  if v.id is null then
    raise exception 'REGRA: apenas tatuadores podem acessar esta área.' using errcode = '42501';
  end if;
  return v;
end;
$$;

/** Orçamento do próprio tatuador, travado para atualização; alheio = "não encontrado". */
create or replace function private.orcamento_do_tatuador(p_id uuid, p_tatuador_id uuid)
returns public.orcamento
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.orcamento;
begin
  select * into v from public.orcamento o where o.id = p_id and o.tatuador_id = p_tatuador_id for update;
  if v.id is null then
    raise exception 'REGRA: orçamento não encontrado.' using errcode = 'P0002';
  end if;
  if v.status not in ('PENDENTE', 'CONTRAPROPOSTA') then
    raise exception 'REGRA: este orçamento não pode mais ser alterado (status atual: %).', v.status using errcode = '23514';
  end if;
  return v;
end;
$$;

/** Orçamento PENDENTE do estúdio do admin, travado; de outro estúdio = "não encontrado". */
create or replace function private.orcamento_pendente_do_admin(p_id uuid)
returns public.orcamento
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.orcamento;
begin
  select * into v from public.orcamento o where o.id = p_id for update;
  if v.id is null or not private.eh_admin_do(v.estudio_id) then
    raise exception 'REGRA: orçamento não encontrado neste estúdio.' using errcode = 'P0002';
  end if;
  if v.status <> 'PENDENTE' then
    raise exception 'REGRA: só dá para decidir um orçamento pendente (status atual: %).', v.status using errcode = '23514';
  end if;
  return v;
end;
$$;
revoke all on function private.exigir_tatuador(), private.orcamento_do_tatuador(uuid, uuid),
  private.orcamento_pendente_do_admin(uuid) from public, anon, authenticated;

create or replace function public.orcamento_enviar(
  p_cliente_nome text, p_descricao text, p_local_corpo text, p_largura_cm numeric, p_altura_cm numeric,
  p_valor_proposto numeric, p_prazo_estimado text, p_observacao_tatuador text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tatuador := private.exigir_tatuador();
  v_id uuid;
begin
  insert into public.orcamento (estudio_id, tatuador_id, cliente_nome, descricao, local_corpo, largura_cm, altura_cm,
                                valor_proposto, prazo_estimado, observacao_tatuador, status)
  values (t.estudio_id, t.id, trim(p_cliente_nome), trim(p_descricao), nullif(trim(p_local_corpo), ''), p_largura_cm,
          p_altura_cm, p_valor_proposto, trim(p_prazo_estimado), nullif(trim(p_observacao_tatuador), ''), 'PENDENTE')
  returning id into v_id;
  perform private.notificar_admins(t.estudio_id, 'ORCAMENTO_ENVIADO',
    t.nome || ' enviou o orçamento de ' || trim(p_cliente_nome) || ' para aprovação.', v_id, 'ORCAMENTO');
  return v_id;
end;
$$;

create or replace function public.orcamento_reenviar(
  p_id uuid, p_cliente_nome text, p_descricao text, p_local_corpo text, p_largura_cm numeric, p_altura_cm numeric,
  p_valor_proposto numeric, p_prazo_estimado text, p_observacao_tatuador text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tatuador := private.exigir_tatuador();
  o public.orcamento := private.orcamento_do_tatuador(p_id, t.id);
begin
  update public.orcamento
     set cliente_nome = trim(p_cliente_nome), descricao = trim(p_descricao), local_corpo = nullif(trim(p_local_corpo), ''),
         largura_cm = p_largura_cm, altura_cm = p_altura_cm, valor_proposto = p_valor_proposto,
         prazo_estimado = trim(p_prazo_estimado), observacao_tatuador = nullif(trim(p_observacao_tatuador), ''),
         status = 'PENDENTE', obs_contraproposta = null, respondido_em = null
   where id = o.id;
  perform private.notificar_admins(t.estudio_id, 'ORCAMENTO_REENVIADO',
    t.nome || ' reenviou o orçamento de ' || trim(p_cliente_nome) || ' para aprovação.', o.id, 'ORCAMENTO');
end;
$$;

create or replace function public.orcamento_cancelar(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tatuador := private.exigir_tatuador();
  o public.orcamento := private.orcamento_do_tatuador(p_id, t.id);
begin
  update public.orcamento set status = 'CANCELADO' where id = o.id;
  perform private.notificar_admins(t.estudio_id, 'ORCAMENTO_CANCELADO',
    t.nome || ' cancelou o orçamento de ' || o.cliente_nome || '.', o.id, 'ORCAMENTO');
end;
$$;

create or replace function private.orcamento_decidir(p_id uuid, p_status text, p_obs text, p_tipo text, p_mensagem text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orcamento := private.orcamento_pendente_do_admin(p_id);
  v_usuario uuid;
begin
  update public.orcamento
     set status = p_status, obs_contraproposta = nullif(trim(p_obs), ''), respondido_em = now()
   where id = o.id;
  select t.usuario_id into v_usuario from public.tatuador t where t.id = o.tatuador_id;
  perform private.notificar_usuario(v_usuario, p_tipo, replace(p_mensagem, '{cliente}', o.cliente_nome), o.id, 'ORCAMENTO');
end;
$$;
revoke all on function private.orcamento_decidir(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.orcamento_aprovar(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  select private.orcamento_decidir(p_id, 'APROVADO', null, 'ORCAMENTO_APROVADO',
    'Seu orçamento de {cliente} foi aprovado pelo estúdio!');
$$;

create or replace function public.orcamento_negar(p_id uuid, p_motivo text)
returns void language sql security definer set search_path = '' as $$
  select private.orcamento_decidir(p_id, 'NEGADO', p_motivo, 'ORCAMENTO_NEGADO',
    'Seu orçamento de {cliente} foi recusado pelo estúdio.');
$$;

create or replace function public.orcamento_pedir_revisao(p_id uuid, p_observacao text)
returns void language sql security definer set search_path = '' as $$
  select private.orcamento_decidir(p_id, 'CONTRAPROPOSTA', p_observacao, 'ORCAMENTO_CONTRAPROPOSTA',
    'O estúdio pediu revisão no orçamento de {cliente}. Ajuste e reenvie.');
$$;

revoke all on function public.orcamento_enviar(text, text, text, numeric, numeric, numeric, text, text),
  public.orcamento_reenviar(uuid, text, text, text, numeric, numeric, numeric, text, text),
  public.orcamento_cancelar(uuid), public.orcamento_aprovar(uuid), public.orcamento_negar(uuid, text),
  public.orcamento_pedir_revisao(uuid, text) from public, anon;
grant execute on function public.orcamento_enviar(text, text, text, numeric, numeric, numeric, text, text),
  public.orcamento_reenviar(uuid, text, text, text, numeric, numeric, numeric, text, text),
  public.orcamento_cancelar(uuid), public.orcamento_aprovar(uuid), public.orcamento_negar(uuid, text),
  public.orcamento_pedir_revisao(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Agenda: notificações (iguais às da versão Java)
-- -----------------------------------------------------------------------------
create or replace function private.notificar_agendamento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin boolean := private.perfil_atual() = 'ADMIN';
  v_usuario uuid;
  v_cliente text;
  v_tatuador text;
begin
  select t.usuario_id, t.nome into v_usuario, v_tatuador from public.tatuador t where t.id = new.tatuador_id;
  select c.nome into v_cliente from public.cliente c where c.id = new.cliente_id;

  if tg_op = 'INSERT' then
    if v_admin then
      perform private.notificar_usuario(v_usuario, 'AGENDAMENTO_NOVO',
        'Nova sessão agendada: ' || v_cliente || ' em ' || private.data_hora_br(new.inicio) || '.', new.id, 'AGENDAMENTO');
    end if;
    return null;
  end if;

  if new.ativo is distinct from old.ativo and not new.ativo then
    if v_admin then
      perform private.notificar_usuario(v_usuario, 'AGENDAMENTO_CANCELADO',
        'Sessão removida: ' || v_cliente || ' em ' || private.data_hora_br(new.inicio) || '.', new.id, 'AGENDAMENTO');
    end if;
  elsif new.status is distinct from old.status then
    if new.status = 'CONCLUIDO' then
      perform private.notificar_admins(new.estudio_id, 'SESSAO_CONCLUIDA',
        'Sessão concluída: ' || v_cliente || ' com ' || v_tatuador || ' (R$ ' ||
        coalesce(to_char(new.valor, 'FM999G999G990D00'), '0,00') || ').', new.id, 'AGENDAMENTO');
    elsif new.status = 'CANCELADO' and v_admin then
      perform private.notificar_usuario(v_usuario, 'AGENDAMENTO_CANCELADO',
        'Sessão cancelada: ' || v_cliente || ' em ' || private.data_hora_br(new.inicio) || '.', new.id, 'AGENDAMENTO');
    end if;
  elsif v_admin and (new.inicio, new.fim, new.tatuador_id, new.cliente_id) is distinct from (old.inicio, old.fim, old.tatuador_id, old.cliente_id) then
    perform private.notificar_usuario(v_usuario, 'AGENDAMENTO_EDITADO',
      'Sessão alterada: ' || v_cliente || ' agora em ' || private.data_hora_br(new.inicio) || '.', new.id, 'AGENDAMENTO');
  end if;
  return null;
end;
$$;
create trigger agendamento_notificar after insert or update on public.agendamento
  for each row execute function private.notificar_agendamento();

-- -----------------------------------------------------------------------------
-- Limite de tatuadores do plano
-- -----------------------------------------------------------------------------
create or replace function private.validar_limite_tatuadores()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limite integer;
  v_ativos integer;
begin
  if not new.ativo or (tg_op = 'UPDATE' and old.ativo) then
    return new;
  end if;
  select e.limite_tatuadores into v_limite from public.estudio e where e.id = new.estudio_id for update;
  select count(*) into v_ativos from public.tatuador t where t.estudio_id = new.estudio_id and t.ativo and t.id <> new.id;
  if v_ativos >= v_limite then
    raise exception 'REGRA: limite de tatuadores do plano atingido (%). Para adicionar mais, faça upgrade do plano.', v_limite
      using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger tatuador_limite before insert or update of ativo on public.tatuador
  for each row execute function private.validar_limite_tatuadores();

-- -----------------------------------------------------------------------------
-- Licença: renovar (SUPER_ADMIN)
-- -----------------------------------------------------------------------------
create or replace function private.limite_padrao_do_tier(p_tier text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_tier when 'STARTER' then 1 when 'PRO' then 3 when 'PREMIUM' then 10 end;
$$;

create or replace function public.estudio_renovar_licenca(p_estudio_id uuid, p_periodicidade text default null)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.estudio;
  v_periodo text;
  v_base date;
  v_novo date;
begin
  if not private.eh_super_admin() then
    raise exception 'REGRA: apenas o suporte da plataforma renova licenças.' using errcode = '42501';
  end if;
  select * into e from public.estudio where id = p_estudio_id for update;
  if e.id is null then
    raise exception 'REGRA: estúdio não encontrado.' using errcode = 'P0002';
  end if;
  v_periodo := upper(coalesce(nullif(trim(p_periodicidade), ''), e.periodicidade));
  if v_periodo is null or v_periodo not in ('MENSAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL') then
    raise exception 'REGRA: periodicidade inválida. Use MENSAL, TRIMESTRAL, SEMESTRAL ou ANUAL.' using errcode = '22023';
  end if;
  -- Renova a partir do vencimento; se já venceu (ou não tem), a partir de hoje.
  v_base := greatest(coalesce(e.data_vencimento, private.hoje()), private.hoje());
  v_novo := (v_base + case v_periodo when 'MENSAL' then interval '1 month' when 'TRIMESTRAL' then interval '3 months'
                                     when 'SEMESTRAL' then interval '6 months' else interval '1 year' end)::date;
  update public.estudio set periodicidade = v_periodo, data_vencimento = v_novo where id = e.id;
  return v_novo;
end;
$$;

revoke all on function public.estudio_renovar_licenca(uuid, text) from public, anon;
grant execute on function public.estudio_renovar_licenca(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Financeiro: resumo do mês (security invoker: o RLS decide o que entra)
--   comissão = valor × percentual / 100, 2 casas; só sessões CONCLUIDO e ativas do mês.
--   TATUADOR: só as próprias sessões e sem "líquido do estúdio".
-- -----------------------------------------------------------------------------
create or replace function public.financeiro_resumo(p_ano integer default null, p_mes integer default null)
returns table (ano integer, mes integer, bruto numeric, comissoes numeric, liquido_estudio numeric, sessoes integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with periodo as (
    select make_date(coalesce(p_ano, extract(year from private.hoje())::int),
                     coalesce(p_mes, extract(month from private.hoje())::int), 1) as inicio
  ), sessoes as (
    select coalesce(a.valor, 0) as valor,
           round(coalesce(a.valor, 0) * coalesce(t.percentual_comissao, 0) / 100, 2) as comissao
      from public.agendamento a
      join public.tatuador t on t.id = a.tatuador_id
      cross join periodo p
     where a.ativo and a.status = 'CONCLUIDO'
       and a.inicio >= (p.inicio::timestamp at time zone 'America/Sao_Paulo')
       and a.inicio <  ((p.inicio + interval '1 month')::timestamp at time zone 'America/Sao_Paulo')
  )
  select extract(year from p.inicio)::int, extract(month from p.inicio)::int,
         coalesce(sum(s.valor), 0), coalesce(sum(s.comissao), 0),
         case when private.perfil_atual() = 'ADMIN' then coalesce(sum(s.valor), 0) - coalesce(sum(s.comissao), 0) end,
         count(s.valor)::int
    from periodo p left join sessoes s on true
   group by p.inicio;
$$;

revoke all on function public.financeiro_resumo(integer, integer) from public, anon;
grant execute on function public.financeiro_resumo(integer, integer) to authenticated;
