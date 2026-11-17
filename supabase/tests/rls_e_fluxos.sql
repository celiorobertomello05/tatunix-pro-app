-- =============================================================================
-- Testes de RLS e fluxos — rode no SQL Editor (ou pelo conector) com as contas de
-- demonstração criadas por scripts/criar-contas-teste.mjs.
--
-- Tudo roda numa transação que NÃO é confirmada: nada fica gravado.
-- Resultado esperado: a coluna "ok" é true em todas as linhas.
-- =============================================================================
begin;

create temp table res (teste text, obtido text, esperado text) on commit drop;
grant all on res to authenticated, anon;

-- Ids das contas de demonstração (lidos antes de trocar de papel).
create temp table contas on commit drop as
  select email, id from auth.users where email like '%@demo.tatunix.example';
grant select on contas to authenticated;

create function pg_temp.como(p_email text, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', (select id from contas where email = p_email), 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

-- Estúdio intruso para testar isolamento.
insert into public.estudio (id, nome, tier) values ('00000000-0000-0000-0000-0000000000e2', 'Outro Estudio', 'STARTER');
insert into public.cliente (estudio_id, nome) values ('00000000-0000-0000-0000-0000000000e2', 'Cliente de outro estudio');

set local role authenticated;

-- ---------------------------------------------------------------- MFA OPCIONAL
-- Sem autenticador cadastrado, a senha basta (aal1).
select pg_temp.como('tatuador@demo.tatunix.example', 'aal1');
insert into res values
  ('sem autenticador: MFA não exigido', public.meu_acesso() ->> 'mfa_exigido', 'false'),
  ('sem autenticador: entra só com senha', ((select count(*) from public.cliente) > 0)::text, 'true');

-- Daqui em diante as contas de demonstração têm autenticador confirmado: o código passa a ser exigido.
reset role;
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
select gen_random_uuid(), id, 'teste', 'totp', 'verified', now(), now(), 'TESTE' from contas;
set local role authenticated;

-- ---------------------------------------------------------------- TATUADOR
select pg_temp.como('tatuador@demo.tatunix.example', 'aal1');
insert into res values
  ('tatuador sem MFA: nada visível', (select count(*) from public.cliente)::text, '0'),
  ('tatuador sem MFA: app pede o código', public.meu_acesso() ->> 'mfa_ok', 'false');

select pg_temp.como('tatuador@demo.tatunix.example', 'aal2');
insert into res values
  ('tatuador com MFA: liberado', public.meu_acesso() ->> 'mfa_ok', 'true'),
  ('tatuador: só clientes do estúdio', (select count(*) from public.cliente where estudio_id = '00000000-0000-0000-0000-0000000000e2')::text, '0'),
  ('tatuador: vê só o próprio cadastro', (select count(*) from public.tatuador where usuario_id <> auth.uid())::text, '0'),
  ('tatuador: sem acesso ao estoque', (select count(*) from public.item_estoque)::text, '0'),
  ('tatuador: sem líquido do estúdio', (select coalesce(liquido_estudio::text, 'nulo') from public.financeiro_resumo()), 'nulo');

insert into res select 'tatuador: envia orçamento',
  (public.orcamento_enviar('Cliente X', 'Dragão', 'Costas', 30, 40, 2500, '3 sessões', null) is not null)::text, 'true';

-- Duas sessões sobrepostas daqui a 30 dias: não depende dos dados de demonstração.
insert into public.agendamento (tatuador_id, cliente_id, inicio, fim)
select t.id, c.id, (private.hoje() + 30 + time '16:00') at time zone 'America/Sao_Paulo',
       (private.hoje() + 30 + time '18:00') at time zone 'America/Sao_Paulo'
  from public.tatuador t, public.cliente c where c.nome = 'Cliente Fictício Um' limit 1;
do $$ begin
  insert into public.agendamento (tatuador_id, cliente_id, inicio, fim)
  select t.id, c.id, (private.hoje() + 30 + time '17:00') at time zone 'America/Sao_Paulo',
         (private.hoje() + 30 + time '19:00') at time zone 'America/Sao_Paulo'
    from public.tatuador t, public.cliente c where c.nome = 'Cliente Fictício Um' limit 1;
  insert into res values ('agenda: conflito de horário bloqueado', 'não bloqueou', '23P01');
exception when exclusion_violation then insert into res values ('agenda: conflito de horário bloqueado', '23P01', '23P01');
end $$;

do $$ begin
  perform public.orcamento_aprovar((select id from public.orcamento where cliente_nome = 'Cliente X'));
  insert into res values ('tatuador: não aprova orçamento', 'aprovou', 'recusado');
exception when others then insert into res values ('tatuador: não aprova orçamento', 'recusado', 'recusado');
end $$;

do $$ begin
  insert into public.orcamento (tatuador_id, cliente_nome, descricao, prazo_estimado)
  select id, 'a', 'b', 'c' from public.tatuador limit 1;
  insert into res values ('orçamento: sem insert direto', 'inseriu', 'recusado');
exception when others then insert into res values ('orçamento: sem insert direto', 'recusado', 'recusado');
end $$;

-- ---------------------------------------------------------------- ADMIN
select pg_temp.como('admin@demo.tatunix.example', 'aal1');
insert into res values
  ('admin sem MFA: nada visível', (select count(*) from public.cliente)::text, '0');

select pg_temp.como('admin@demo.tatunix.example', 'aal2');
insert into res values
  ('admin: não vê outro estúdio', (select count(*) from public.cliente where estudio_id = '00000000-0000-0000-0000-0000000000e2')::text, '0'),
  ('admin: vê só o próprio estúdio', (select count(*) from public.estudio)::text, '1');

select public.orcamento_pedir_revisao((select id from public.orcamento where cliente_nome = 'Cliente X'), 'Ajuste o valor');
do $$ begin
  perform public.orcamento_aprovar((select id from public.orcamento where cliente_nome = 'Cliente X'));
  insert into res values ('orçamento: só decide PENDENTE', 'aprovou', 'recusado');
exception when others then insert into res values ('orçamento: só decide PENDENTE', 'recusado', 'recusado');
end $$;

select public.cliente_definir_documentos((select id from public.cliente where nome = 'Cliente Fictício Um'), '123.456.789-09', 'MG-12.345.678');
insert into res values
  ('cpf: decifra para quem pode', (select cpf from public.cliente_documentos((select id from public.cliente where nome = 'Cliente Fictício Um'))), '123.456.789-09'),
  ('cpf: busca por hash', (select count(*) from public.cliente_buscar_por_cpf('12345678909'))::text, '1');

update public.estudio set meta_faturamento = 20000;
insert into res values ('admin: salva meta do estúdio', (select meta_faturamento::text from public.estudio limit 1), '20000.00');

do $$ begin
  perform public.servidor_criar_estudio('X', null, null, 'PRO', 'MENSAL', null);
  insert into res values ('funções do servidor fechadas para o app', 'executou', 'recusado');
exception when others then insert into res values ('funções do servidor fechadas para o app', 'recusado', 'recusado');
end $$;

do $$ begin
  update public.perfil_usuario set ativo = false where id = auth.uid();
  insert into res values ('usuário não se desativa/promove', 'alterou', 'recusado');
exception when others then insert into res values ('usuário não se desativa/promove', 'recusado', 'recusado');
end $$;

do $$ begin
  update public.estudio set tier = 'PREMIUM';
  insert into res values ('admin: não muda o próprio plano', 'mudou', 'recusado');
exception when others then insert into res values ('admin: não muda o próprio plano', 'recusado', 'recusado');
end $$;

-- ---------------------------------------------------------------- TATUADOR de novo
select pg_temp.como('tatuador@demo.tatunix.example', 'aal2');
insert into res values ('notificação de revisão chegou', (select string_agg(tipo, ',') from public.notificacao), 'ORCAMENTO_CONTRAPROPOSTA');
select public.orcamento_reenviar((select id from public.orcamento where cliente_nome = 'Cliente X'),
  'Cliente X', 'Dragão', 'Costas', 30, 40, 2200, '3 sessões', null);
insert into res values ('reenvio volta para PENDENTE', (select status from public.orcamento where cliente_nome = 'Cliente X'), 'PENDENTE');

-- ---------------------------------------------------------------- SUPER_ADMIN
select pg_temp.como('superadmin@demo.tatunix.example', 'aal1');
insert into res values ('super sem MFA: nada visível', (select count(*) from public.estudio)::text, '0');
select pg_temp.como('superadmin@demo.tatunix.example', 'aal2');
insert into res values
  ('super: vê todos os estúdios', (select count(*) from public.estudio)::text, '2'),
  ('super: não vê clientes dos estúdios', (select count(*) from public.cliente)::text, '0');

-- ---------------------------------------------------------------- ANÔNIMO
set local role anon;
do $$ begin
  perform count(*) from public.cliente;
  insert into res values ('anônimo: sem acesso', 'leu', 'recusado');
exception when others then insert into res values ('anônimo: sem acesso', 'recusado', 'recusado');
end $$;

reset role;
insert into res values ('cpf: cifrado em repouso',
  (select (position(convert_to('123.456', 'UTF8') in cpf_cifrado) = 0)::text from public.cliente where nome = 'Cliente Fictício Um'), 'true');

select teste, obtido = esperado as ok, obtido, esperado from res;
rollback;
