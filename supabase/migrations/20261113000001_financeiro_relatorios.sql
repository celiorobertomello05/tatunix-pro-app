-- =============================================================================
-- Tatunix Pro — financeiro, caixa e relatórios (FinanceiroController.java e
-- RelatorioController.java). Todas são SECURITY INVOKER: o RLS decide o que entra,
-- e ainda conferem o perfil (só ADMIN, como na versão Java).
--
-- Regras:
--   * só contam sessões CONCLUIDO e ativas, pelo início no fuso de São Paulo;
--   * comissão = valor × percentual / 100, arredondada em 2 casas; valor nulo = 0;
--   * caixa: entradas = sessões concluídas + lançamentos ENTRADA; saídas = SAIDA.
-- =============================================================================

create or replace function private.exigir_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.acesso_liberado() or private.perfil_atual() <> 'ADMIN' then
    raise exception 'REGRA: apenas o administrador do estúdio pode ver esta área.' using errcode = '42501';
  end if;
end;
$$;
grant execute on function private.exigir_admin() to authenticated;

/** Instante de início de um dia (data local de São Paulo). */
create or replace function private.inicio_dia_sp(p_data date)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select (p_data::timestamp at time zone 'America/Sao_Paulo');
$$;
grant execute on function private.inicio_dia_sp(date) to authenticated;

-- -----------------------------------------------------------------------------
-- Comissões por tatuador no mês
-- -----------------------------------------------------------------------------
create or replace function public.financeiro_por_tatuador(p_ano integer default null, p_mes integer default null)
returns table (tatuador_id uuid, usuario_id uuid, nome text, bruto numeric, comissao numeric, sessoes integer)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_inicio date := make_date(coalesce(p_ano, extract(year from private.hoje())::int),
                             coalesce(p_mes, extract(month from private.hoje())::int), 1);
begin
  perform private.exigir_admin();
  return query
    select t.id, t.usuario_id, t.nome,
           coalesce(sum(coalesce(a.valor, 0)), 0),
           coalesce(sum(round(coalesce(a.valor, 0) * coalesce(t.percentual_comissao, 0) / 100, 2)), 0),
           count(a.id)::int
      from public.agendamento a
      join public.tatuador t on t.id = a.tatuador_id
     where a.ativo and a.status = 'CONCLUIDO'
       and a.inicio >= private.inicio_dia_sp(v_inicio)
       and a.inicio <  private.inicio_dia_sp((v_inicio + interval '1 month')::date)
     group by t.id, t.usuario_id, t.nome
     order by 5 desc, t.nome;
end;
$$;

-- -----------------------------------------------------------------------------
-- Caixa do mês: entradas, saídas e saldo
-- -----------------------------------------------------------------------------
create or replace function public.financeiro_painel(p_ano integer default null, p_mes integer default null)
returns json
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_inicio date := make_date(coalesce(p_ano, extract(year from private.hoje())::int),
                             coalesce(p_mes, extract(month from private.hoje())::int), 1);
  v_fim date := (v_inicio + interval '1 month')::date;
  v_entradas json;
  v_saidas json;
  v_total_entradas numeric;
  v_total_saidas numeric;
begin
  perform private.exigir_admin();

  with linhas as (
    select null::uuid as id, 'Sessão ' || c.nome as descricao, coalesce(a.valor, 0) as valor,
           null::text as forma_pagamento, 'SESSAO' as origem,
           (a.inicio at time zone 'America/Sao_Paulo')::date as data
      from public.agendamento a join public.cliente c on c.id = a.cliente_id
     where a.ativo and a.status = 'CONCLUIDO'
       and a.inicio >= private.inicio_dia_sp(v_inicio) and a.inicio < private.inicio_dia_sp(v_fim)
    union all
    select m.id, m.descricao, m.valor, m.forma_pagamento, 'LANCAMENTO', m.data
      from public.movimentacao m
     where m.ativo and m.tipo = 'ENTRADA' and m.data >= v_inicio and m.data < v_fim
  )
  select coalesce(json_agg(l order by l.data desc, l.descricao), '[]'::json), coalesce(sum(l.valor), 0)
    into v_entradas, v_total_entradas from linhas l;

  select coalesce(json_agg(s order by s.data desc, s.descricao), '[]'::json), coalesce(sum(s.valor), 0)
    into v_saidas, v_total_saidas
    from (select m.id, m.descricao, m.valor, m.forma_pagamento, 'LANCAMENTO' as origem, m.data
            from public.movimentacao m
           where m.ativo and m.tipo = 'SAIDA' and m.data >= v_inicio and m.data < v_fim) s;

  return json_build_object(
    'ano', extract(year from v_inicio)::int,
    'mes', extract(month from v_inicio)::int,
    'entradas', v_entradas,
    'saidas', v_saidas,
    'total_entradas', v_total_entradas,
    'total_saidas', v_total_saidas,
    'saldo', v_total_entradas - v_total_saidas
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Relatório de um período [inicio, fim] (datas inclusivas)
-- -----------------------------------------------------------------------------
create or replace function public.relatorio_periodo(p_inicio date, p_fim date)
returns json
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_de timestamptz;
  v_ate timestamptz;
  v_resultado json;
begin
  perform private.exigir_admin();
  if p_inicio is null or p_fim is null or p_fim < p_inicio then
    raise exception 'REGRA: período inválido.' using errcode = '22023';
  end if;
  if p_fim - p_inicio > 366 then
    raise exception 'REGRA: escolha um período de até um ano.' using errcode = '22023';
  end if;
  v_de := private.inicio_dia_sp(p_inicio);
  v_ate := private.inicio_dia_sp(p_fim + 1);

  with sessoes as (
    select a.*, t.nome as tatuador_nome, coalesce(t.percentual_comissao, 0) as percentual, c.nome as cliente_nome
      from public.agendamento a
      join public.tatuador t on t.id = a.tatuador_id
      join public.cliente c on c.id = a.cliente_id
     where a.ativo and a.inicio >= v_de and a.inicio < v_ate
  ), concluidas as (
    select * from sessoes where status = 'CONCLUIDO'
  )
  select json_build_object(
    'inicio', p_inicio,
    'fim', p_fim,
    'faturamento', (select coalesce(sum(coalesce(valor, 0)), 0) from concluidas),
    'comissoes', (select coalesce(sum(round(coalesce(valor, 0) * percentual / 100, 2)), 0) from concluidas),
    'sessoes_concluidas', (select count(*) from concluidas),
    'ticket_medio', (select case when count(*) = 0 then 0 else round(sum(coalesce(valor, 0)) / count(*), 2) end from concluidas),
    'por_status', (select coalesce(json_object_agg(status, qtd), '{}'::json)
                     from (select status, count(*) as qtd from sessoes group by status) x),
    'ranking_tatuadores', (select coalesce(json_agg(r order by r.faturamento desc), '[]'::json)
                             from (select tatuador_nome as nome, sum(coalesce(valor, 0)) as faturamento, count(*) as sessoes
                                     from concluidas group by tatuador_id, tatuador_nome) r),
    'top_clientes', (select coalesce(json_agg(r order by r.valor desc), '[]'::json)
                       from (select cliente_nome as nome, sum(coalesce(valor, 0)) as valor, count(*) as sessoes
                               from concluidas group by cliente_id, cliente_nome
                               order by 2 desc limit 10) r)
  ) into v_resultado;
  return v_resultado;
end;
$$;

revoke all on function public.financeiro_por_tatuador(integer, integer), public.financeiro_painel(integer, integer),
  public.relatorio_periodo(date, date) from public, anon;
grant execute on function public.financeiro_por_tatuador(integer, integer), public.financeiro_painel(integer, integer),
  public.relatorio_periodo(date, date) to authenticated;
