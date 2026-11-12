-- =============================================================================
-- Testes da Etapa 5: alertas automáticos e rotação da chave de CPF/RG.
-- Tudo numa transação desfeita no fim (inclusive a troca da chave no Vault).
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

-- 35 leituras de CPF pelo admin na última hora
insert into public.log_auditoria (usuario_id, perfil, estudio_id, acao, tabela)
select (select id from contas where email like 'admin@%'), 'ADMIN', (select id from public.estudio limit 1), 'VER_DOCUMENTOS', 'cliente'
  from generate_series(1, 35);
insert into res select 'regra de leitura em massa dispara', private.verificar_alertas()::text, '1';
insert into res select 'não duplica o alerta na mesma hora', private.verificar_alertas()::text, '0';

-- Rotação da chave
update public.cliente
   set cpf_cifrado = private.cifrar('529.982.247-25'), rg_cifrado = private.cifrar('RG-X'), cpf_hash = private.hash_documento('52998224725')
 where nome = 'Cliente Fictício Um';
create temp table antes on commit drop as
  select private.chave_pii() as k, (select cpf_cifrado from public.cliente where nome = 'Cliente Fictício Um') as c;
insert into res select 'rotação recifrou registros', (private.rotacionar_chave_pii() >= 1)::text, 'true';
insert into res select 'chave mudou', ((select k from antes) <> private.chave_pii())::text, 'true';
insert into res select 'dado cifrado mudou', ((select c from antes) <> (select cpf_cifrado from public.cliente where nome = 'Cliente Fictício Um'))::text, 'true';
insert into res select 'decifra com a chave nova',
  (select private.decifrar(cpf_cifrado) || '|' || private.decifrar(rg_cifrado) from public.cliente where nome = 'Cliente Fictício Um'),
  '529.982.247-25|RG-X';
insert into res select 'hash de busca recalculado',
  ((select cpf_hash from public.cliente where nome = 'Cliente Fictício Um') = private.hash_documento('52998224725'))::text, 'true';

-- Quem vê e resolve alertas
set local role authenticated;
select pg_temp.como('superadmin@demo.tatunix.example', 'aal2');
insert into res select 'super vê o alerta', (select count(*) from public.alerta_seguranca)::text, '1';
update public.alerta_seguranca set resolvido = true, resolvido_em = now();
insert into res select 'super resolve o alerta', (select count(*) from public.alerta_seguranca where resolvido)::text, '1';
select pg_temp.como('admin@demo.tatunix.example', 'aal2');
insert into res select 'admin não vê alertas', (select count(*) from public.alerta_seguranca)::text, '0';
do $$ begin
  perform private.rotacionar_chave_pii();
  insert into res values ('app não rotaciona a chave', 'executou', 'recusado');
exception when others then insert into res values ('app não rotaciona a chave', 'recusado', 'recusado');
end $$;
reset role;
insert into res select 'job agendado no pg_cron', (select count(*) from cron.job where jobname = 'tatunix_verificar_alertas')::text, '1';

select count(*) filter (where obtido = esperado) as ok, count(*) as total,
       string_agg(teste || ' => ' || coalesce(obtido, 'null'), '; ') filter (where obtido is distinct from esperado) as falhas
  from res;
rollback;
