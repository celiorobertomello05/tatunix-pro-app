-- =============================================================================
-- Tatunix Pro — módulos de apoio: anexos, avaliações e marketing
-- (AnexoController, AvaliacaoController e MarketingController da versão Java).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Anexos
-- -----------------------------------------------------------------------------
-- Quem enviou um arquivo pode apagá-lo (desfazer upload cujo registro falhou).
create policy anexos_apagar_proprio on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and owner_id = auth.uid()::text and private.acesso_liberado());

/**
 * Anexo de orçamento (imagem de referência): só o tatuador dono envia, e só enquanto
 * o orçamento ainda pode ser alterado (PENDENTE ou CONTRAPROPOSTA), como na versão Java.
 */
create or replace function private.validar_anexo_orcamento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.orcamento_id is not null and auth.uid() is not null and not exists (
    select 1 from public.orcamento o
     where o.id = new.orcamento_id
       and o.tatuador_id = private.tatuador_atual()
       and o.status in ('PENDENTE', 'CONTRAPROPOSTA')
  ) then
    raise exception 'REGRA: só o tatuador dono anexa imagens, e só enquanto o orçamento está em aberto.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger anexo_validar_orcamento before insert on public.anexo
  for each row execute function private.validar_anexo_orcamento();

-- -----------------------------------------------------------------------------
-- Avaliações
-- -----------------------------------------------------------------------------
/** Sessões concluídas do estúdio ainda sem avaliação (ADMIN). */
create or replace function public.avaliacoes_sessoes_avaliaveis()
returns table (agendamento_id uuid, inicio timestamptz, cliente_nome text, tatuador_nome text, valor numeric)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  perform private.exigir_admin();
  return query
    select a.id, a.inicio, c.nome, t.nome, a.valor
      from public.agendamento a
      join public.cliente c on c.id = a.cliente_id
      join public.tatuador t on t.id = a.tatuador_id
     where a.ativo and a.status = 'CONCLUIDO'
       and not exists (select 1 from public.avaliacao v where v.agendamento_id = a.id)
     order by a.inicio desc
     limit 50;
end;
$$;

/**
 * Ranking de tatuadores por nota média (ADMIN e TATUADOR do estúdio, como na versão Java).
 * Devolve só agregados: o tatuador não vê as avaliações individuais dos colegas.
 */
create or replace function public.avaliacoes_ranking()
returns table (tatuador_id uuid, nome text, media numeric, total integer)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.nome, round(avg(v.nota)::numeric, 2), count(*)::int
    from public.avaliacao v
    join public.agendamento a on a.id = v.agendamento_id
    join public.tatuador t on t.id = a.tatuador_id
   where private.eh_do_estudio(v.estudio_id)
     and v.estudio_id = private.estudio_atual()
   group by t.id, t.nome
   order by 3 desc, 4 desc, t.nome;
$$;

-- -----------------------------------------------------------------------------
-- Marketing (ADMIN)
-- -----------------------------------------------------------------------------
create or replace function public.marketing_painel(p_mes integer default null, p_meses_sem_retorno integer default 3)
returns json
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_mes integer := coalesce(p_mes, extract(month from private.hoje())::int);
  v_meses integer := greatest(coalesce(p_meses_sem_retorno, 3), 1);
  v_limite date := (private.hoje() - make_interval(months => v_meses))::date;
  v_resultado json;
begin
  perform private.exigir_admin();
  if v_mes not between 1 and 12 then
    raise exception 'REGRA: mês inválido.' using errcode = '22023';
  end if;

  with ultima as (
    select c.id, c.nome, c.telefone, c.data_nascimento,
           max((a.inicio at time zone 'America/Sao_Paulo')::date) filter (where a.status = 'CONCLUIDO' and a.ativo) as ultima_sessao,
           count(a.id) filter (where a.status = 'CONCLUIDO' and a.ativo) as concluidas
      from public.cliente c
      left join public.agendamento a on a.cliente_id = c.id
     where c.ativo
     group by c.id, c.nome, c.telefone, c.data_nascimento
  )
  select json_build_object(
    'mes', v_mes,
    'meses_sem_retorno', v_meses,
    'aniversariantes', (
      select coalesce(json_agg(x order by x.dia, x.nome), '[]'::json)
        from (select id, nome, telefone, data_nascimento, extract(day from data_nascimento)::int as dia
                from ultima where extract(month from data_nascimento) = v_mes) x),
    'sem_retorno', (
      select coalesce(json_agg(x order by x.ultima_sessao nulls first, x.nome), '[]'::json)
        from (select id, nome, telefone, ultima_sessao,
                     case when ultima_sessao is null then null else private.hoje() - ultima_sessao end as dias
                from ultima where ultima_sessao is null or ultima_sessao < v_limite) x),
    'retencao', json_build_object(
      'clientes_ativos', (select count(*) from ultima),
      'com_mais_de_uma_sessao', (select count(*) from ultima where concluidas > 1),
      'percentual', (select case when count(*) = 0 then 0
                                 else round(100.0 * count(*) filter (where concluidas > 1) / count(*), 2) end from ultima)
    )
  ) into v_resultado;
  return v_resultado;
end;
$$;

revoke all on function public.avaliacoes_sessoes_avaliaveis(), public.avaliacoes_ranking(),
  public.marketing_painel(integer, integer) from public, anon;
grant execute on function public.avaliacoes_sessoes_avaliaveis(), public.avaliacoes_ranking(),
  public.marketing_painel(integer, integer) to authenticated;
