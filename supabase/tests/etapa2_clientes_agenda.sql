-- =============================================================================
-- Testes da Etapa 2 (clientes, documentos, agenda, notificações).
-- Rode no SQL Editor com as contas de demonstração. Nada fica gravado.
-- Resultado esperado: ok = total.
-- =============================================================================
begin;
create temp table res (teste text, obtido text, esperado text) on commit drop;
grant all on res to authenticated;
create temp table contas on commit drop as select email, id from auth.users where email like '%@demo.tatunix.example';
grant select on contas to authenticated;
create function pg_temp.como(p_email text, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', (select id from contas where email = p_email), 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;
set local role authenticated;

-- TATUADOR cadastra cliente com documentos e depois troca só o CPF
select pg_temp.como('tatuador@demo.tatunix.example', 'aal1');
insert into public.cliente (nome, telefone) values ('Cliente Teste Etapa 2', '(11) 90000-0099');
select public.cliente_definir_documentos((select id from public.cliente where nome = 'Cliente Teste Etapa 2'), '123.456.789-09', 'RG-TESTE-1');
select public.cliente_definir_documentos((select id from public.cliente where nome = 'Cliente Teste Etapa 2'), '529.982.247-25', null);
insert into res select 'documentos: troca CPF e mantém RG',
  (select cpf || '|' || rg from public.cliente_documentos((select id from public.cliente where nome = 'Cliente Teste Etapa 2'))),
  '529.982.247-25|RG-TESTE-1';
insert into res select 'busca por telefone (últimos 4)', (select count(*) from public.cliente where telefone ilike '%0099%')::text, '1';

-- TATUADOR agenda na própria agenda num horário livre e conclui
insert into public.agendamento (tatuador_id, cliente_id, inicio, fim, valor)
select (select id from public.tatuador limit 1), (select id from public.cliente where nome = 'Cliente Teste Etapa 2'),
       (private.hoje() + 1 + time '10:00') at time zone 'America/Sao_Paulo',
       (private.hoje() + 1 + time '11:00') at time zone 'America/Sao_Paulo', 300;
insert into res select 'tatuador agenda sessão', (select count(*) from public.agendamento where valor = 300)::text, '1';
update public.agendamento set status = 'CONCLUIDO' where valor = 300;
insert into res select 'histórico do cliente',
  (select count(*) from public.agendamento where cliente_id = (select id from public.cliente where nome = 'Cliente Teste Etapa 2'))::text, '1';

-- ADMIN recebe a notificação de conclusão e marca tudo como lido
select pg_temp.como('admin@demo.tatunix.example', 'aal2');
insert into res select 'admin notificado da conclusão', (select count(*) from public.notificacao where tipo = 'SESSAO_CONCLUIDA' and not lida)::text, '1';
update public.notificacao set lida = true where lida = false;
insert into res select 'admin marca todas como lidas', (select count(*) from public.notificacao where not lida)::text, '0';

-- ADMIN agenda para o tatuador: o tatuador é notificado
insert into public.agendamento (tatuador_id, cliente_id, inicio, fim)
select (select id from public.tatuador limit 1), (select id from public.cliente where nome = 'Cliente Teste Etapa 2'),
       (private.hoje() + 2 + time '10:00') at time zone 'America/Sao_Paulo',
       (private.hoje() + 2 + time '11:00') at time zone 'America/Sao_Paulo';
select pg_temp.como('tatuador@demo.tatunix.example', 'aal1');
insert into res select 'tatuador notificado do agendamento', (select count(*) from public.notificacao where tipo = 'AGENDAMENTO_NOVO')::text, '1';

-- TATUADOR exclui o cliente (anonimiza)
select public.cliente_excluir((select id from public.cliente where nome = 'Cliente Teste Etapa 2'));
insert into res select 'excluir anonimiza', (select count(*) from public.cliente where nome = 'Cliente Teste Etapa 2' and ativo)::text, '0';

select count(*) filter (where obtido = esperado) as ok, count(*) as total,
       string_agg(teste || ' => ' || coalesce(obtido, 'null'), '; ') filter (where obtido is distinct from esperado) as falhas
  from res;
rollback;
