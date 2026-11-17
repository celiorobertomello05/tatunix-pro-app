-- =============================================================================
-- Testes das correções da auditoria de 15/11/2026 (docs/auditoria-seguranca.md).
-- Dados de demonstração. Nada fica gravado. Resultado esperado: ok = total.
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

-- MFA ativado: tatuador sem o segundo fator não vê nada
select pg_temp.como('tatuador@demo.tatunix.example', 'aal1');
insert into res values ('MFA ativado: tatuador sem aal2 não vê clientes', (select count(*) from public.cliente)::text, '0');

-- AU-01: sessão concluída travada para o tatuador
select pg_temp.como('tatuador@demo.tatunix.example', 'aal2');
do $$ begin
  update public.agendamento set valor = 99999 where status = 'CONCLUIDO';
  insert into res values ('AU-01 tatuador não muda valor de sessão concluída', 'mudou', 'recusado');
exception when others then insert into res values ('AU-01 tatuador não muda valor de sessão concluída', 'recusado', 'recusado');
end $$;
do $$ begin
  update public.agendamento set status = 'AGENDADO' where status = 'CONCLUIDO';
  insert into res values ('AU-01 tatuador não reabre sessão concluída', 'reabriu', 'recusado');
exception when others then insert into res values ('AU-01 tatuador não reabre sessão concluída', 'recusado', 'recusado');
end $$;
update public.agendamento set descricao = coalesce(descricao, '') || ' (nota)' where status = 'AGENDADO';
insert into res select 'AU-01 tatuador ainda edita sessão agendada',
  (select count(*) from public.agendamento where descricao like '%(nota)')::text, '1';

-- AU-02: foto só da própria conta
do $$ begin
  update public.perfil_usuario
     set foto_path = 'plataforma/' || (select id from contas where email like 'superadmin@%') || '.png'
   where id = auth.uid();
  insert into res values ('AU-02 foto apontando para arquivo alheio', 'aceitou', 'recusado');
exception when others then insert into res values ('AU-02 foto apontando para arquivo alheio', 'recusado', 'recusado');
end $$;
update public.perfil_usuario
   set foto_path = (select estudio_id::text from public.perfil_usuario where id = auth.uid()) || '/' || auth.uid() || '.jpg'
 where id = auth.uid();
insert into res select 'AU-02 foto própria aceita', (select (foto_path like '%.jpg')::text from public.perfil_usuario where id = auth.uid()), 'true';

-- AU-01: o ADMIN continua podendo corrigir
select pg_temp.como('admin@demo.tatunix.example', 'aal2');
update public.agendamento set valor = 850 where status = 'CONCLUIDO';
insert into res select 'AU-01 admin corrige sessão concluída', (select valor::text from public.agendamento where status = 'CONCLUIDO'), '850.00';

-- AU-03: policies reescritas continuam com o mesmo resultado
insert into res select 'AU-03 admin vê perfis do estúdio', (select count(*) from public.perfil_usuario)::text, '2';
select pg_temp.como('tatuador@demo.tatunix.example', 'aal2');
insert into res select 'AU-03 tatuador vê só o próprio cadastro', (select count(*) from public.tatuador)::text, '1';

select count(*) filter (where obtido = esperado) as ok, count(*) as total,
       string_agg(teste || ' => ' || coalesce(obtido, 'null'), '; ') filter (where obtido is distinct from esperado) as falhas
  from res;
rollback;
