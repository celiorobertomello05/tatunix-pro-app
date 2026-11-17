-- =============================================================================
-- Testes da Etapa 3 (financeiro, caixa e relatórios), com os dados de demonstração:
-- uma sessão CONCLUIDA de R$ 800 hoje, tatuador com comissão de 40%.
-- Nada fica gravado. Resultado esperado: ok = total.
-- =============================================================================
begin;
create temp table res (teste text, obtido text, esperado text) on commit drop;
grant all on res to authenticated;
create temp table contas on commit drop as select email, id from auth.users where email like '%@demo.tatunix.example';
grant select on contas to authenticated;
create function pg_temp.como(p_email text, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', (select id from contas where email = p_email), 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;
-- Contas de demonstração com autenticador confirmado (MFA ativado): sem aal2 nada é liberado.
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
select gen_random_uuid(), id, 'teste', 'totp', 'verified', now(), now(), 'TESTE' from contas;
set local role authenticated;

-- ADMIN com MFA
select pg_temp.como('admin@demo.tatunix.example', 'aal2');
insert into public.movimentacao (tipo, descricao, valor, forma_pagamento, data) values ('SAIDA', 'Agulhas', 100, 'PIX', private.hoje());
insert into public.movimentacao (tipo, descricao, valor, forma_pagamento, data) values ('ENTRADA', 'Venda de pomada', 50, 'DINHEIRO', private.hoje());

insert into res select 'comissão do tatuador (40% de 800)', (select comissao::text from public.financeiro_por_tatuador()), '320.00';
insert into res select 'caixa: entradas = sessão + lançamento', (public.financeiro_painel() ->> 'total_entradas'), '850.00';
insert into res select 'caixa: saídas', (public.financeiro_painel() ->> 'total_saidas'), '100.00';
insert into res select 'caixa: saldo', (public.financeiro_painel() ->> 'saldo'), '750.00';
update public.movimentacao set ativo = false where descricao = 'Agulhas';
insert into res select 'caixa: lançamento removido sai do saldo', (public.financeiro_painel() ->> 'saldo'), '850.00';

insert into res select 'relatório: ticket médio',
  (public.relatorio_periodo(private.hoje() - 1, private.hoje()) ->> 'ticket_medio'), '800.00';
insert into res select 'relatório: sessões por status',
  (public.relatorio_periodo(private.hoje() - 1, private.hoje()) -> 'por_status' ->> 'CONCLUIDO'), '1';
insert into res select 'relatório: ranking',
  (public.relatorio_periodo(private.hoje() - 1, private.hoje()) -> 'ranking_tatuadores' -> 0 ->> 'nome'), 'Tatuador Demo';

do $$ begin
  perform public.relatorio_periodo(private.hoje(), private.hoje() - 1);
  insert into res values ('relatório: período invertido recusado', 'aceitou', 'recusado');
exception when others then insert into res values ('relatório: período invertido recusado', 'recusado', 'recusado');
end $$;

-- ADMIN sem MFA
select pg_temp.como('admin@demo.tatunix.example', 'aal1');
do $$ begin
  perform public.financeiro_painel();
  insert into res values ('admin sem MFA: caixa recusado', 'aceitou', 'recusado');
exception when others then insert into res values ('admin sem MFA: caixa recusado', 'recusado', 'recusado');
end $$;

-- TATUADOR
select pg_temp.como('tatuador@demo.tatunix.example', 'aal2');
do $$ begin
  perform public.financeiro_por_tatuador();
  insert into res values ('tatuador: comissões de todos recusado', 'aceitou', 'recusado');
exception when others then insert into res values ('tatuador: comissões de todos recusado', 'recusado', 'recusado');
end $$;
do $$ begin
  perform public.relatorio_periodo(private.hoje(), private.hoje());
  insert into res values ('tatuador: relatório recusado', 'aceitou', 'recusado');
exception when others then insert into res values ('tatuador: relatório recusado', 'recusado', 'recusado');
end $$;
insert into res select 'tatuador: não vê lançamentos do caixa', (select count(*) from public.movimentacao)::text, '0';

select count(*) filter (where obtido = esperado) as ok, count(*) as total,
       string_agg(teste || ' => ' || coalesce(obtido, 'null'), '; ') filter (where obtido is distinct from esperado) as falhas
  from res;
rollback;
