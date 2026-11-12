-- =============================================================================
-- Testes da Etapa 4 (anexos, estoque, avaliações, marketing, auditoria).
-- Usa os dados de demonstração. Nada fica gravado. Resultado esperado: ok = total.
-- =============================================================================
begin;
create temp table res (teste text, obtido text, esperado text) on commit drop;
grant all on res to authenticated;
create temp table contas on commit drop as select email, id from auth.users where email like '%@demo.tatunix.example';
grant select on contas to authenticated;
create temp table ref on commit drop as
  select (select id from public.estudio where nome like 'Black Gold%') as estudio,
         (select id from public.agendamento where status = 'CONCLUIDO' limit 1) as sessao_concluida,
         (select id from public.agendamento where status = 'AGENDADO' limit 1) as sessao_agendada,
         (select id from public.orcamento limit 1) as orcamento;
grant select on ref to authenticated;
create function pg_temp.como(p_email text, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', (select id from contas where email = p_email), 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;
set local role authenticated;

-- ------------------------------------------------------------ TATUADOR
select pg_temp.como('tatuador@demo.tatunix.example', 'aal2');
insert into public.anexo (orcamento_id, tipo, nome_original, caminho, content_type, tamanho)
select orcamento, 'REFERENCIA', 'ref.png', estudio || '/teste-ref.png', 'image/png', 100 from ref;
insert into res select 'tatuador anexa referência no orçamento aberto', (select count(*) from public.anexo where caminho like '%/teste-ref.png')::text, '1';

do $$ begin
  insert into public.anexo (orcamento_id, tipo, nome_original, caminho, content_type, tamanho)
  select orcamento, 'REFERENCIA', 'x.png', '00000000-0000-0000-0000-000000000000/x.png', 'image/png', 100 from ref;
  insert into res values ('anexo fora da pasta do estúdio', 'aceitou', 'recusado');
exception when others then insert into res values ('anexo fora da pasta do estúdio', 'recusado', 'recusado');
end $$;

do $$ begin
  insert into public.anexo (orcamento_id, tipo, nome_original, caminho, content_type, tamanho)
  select orcamento, 'REFERENCIA', 'x.svg', estudio || '/x.svg', 'image/svg+xml', 100 from ref;
  insert into res values ('anexo SVG recusado', 'aceitou', 'recusado');
exception when others then insert into res values ('anexo SVG recusado', 'recusado', 'recusado');
end $$;

do $$ begin
  insert into public.avaliacao (agendamento_id, nota) select sessao_concluida, 5 from ref;
  insert into res values ('tatuador não registra avaliação', 'aceitou', 'recusado');
exception when others then insert into res values ('tatuador não registra avaliação', 'recusado', 'recusado');
end $$;

insert into res select 'tatuador não vê estoque', (select count(*) from public.item_estoque)::text, '0';
insert into res select 'tatuador não vê log de auditoria', (select count(*) from public.log_auditoria)::text, '0';
do $$ begin
  perform public.marketing_painel(null, 3);
  insert into res values ('tatuador sem marketing', 'aceitou', 'recusado');
exception when others then insert into res values ('tatuador sem marketing', 'recusado', 'recusado');
end $$;

-- ------------------------------------------------------------ ADMIN
select pg_temp.como('admin@demo.tatunix.example', 'aal2');
insert into res select 'sessões avaliáveis', (select count(*) from public.avaliacoes_sessoes_avaliaveis())::text, '1';
insert into public.avaliacao (agendamento_id, nota, comentario) select sessao_concluida, 5, 'Ótimo trabalho' from ref;
insert into res select 'admin avalia sessão concluída', (select count(*) from public.avaliacao)::text, '1';
do $$ begin
  insert into public.avaliacao (agendamento_id, nota) select sessao_concluida, 4 from ref;
  insert into res values ('uma avaliação por sessão', 'aceitou', 'recusado');
exception when others then insert into res values ('uma avaliação por sessão', 'recusado', 'recusado');
end $$;
do $$ begin
  insert into public.avaliacao (agendamento_id, nota) select sessao_agendada, 5 from ref;
  insert into res values ('não avalia sessão não concluída', 'aceitou', 'recusado');
exception when others then insert into res values ('não avalia sessão não concluída', 'recusado', 'recusado');
end $$;

do $$ begin
  insert into public.anexo (orcamento_id, tipo, nome_original, caminho, content_type, tamanho)
  select orcamento, 'REFERENCIA', 'y.png', estudio || '/y.png', 'image/png', 100 from ref;
  insert into res values ('admin não anexa no orçamento do tatuador', 'aceitou', 'recusado');
exception when others then insert into res values ('admin não anexa no orçamento do tatuador', 'recusado', 'recusado');
end $$;

insert into public.item_estoque (nome, quantidade, estoque_minimo) values ('Agulha 3RL', 2, 5);
insert into res select 'admin cadastra item de estoque', (select count(*) from public.item_estoque)::text, '1';

insert into res select 'marketing: retenção calculada', (public.marketing_painel(null, 3) -> 'retencao' ->> 'clientes_ativos'), '2';
insert into res select 'admin vê o log do estúdio', ((select count(*) from public.log_auditoria) > 0)::text, 'true';

-- ------------------------------------------------------------ TATUADOR de novo
select pg_temp.como('tatuador@demo.tatunix.example', 'aal2');
insert into res select 'tatuador vê o ranking (agregado)', (select total::text from public.avaliacoes_ranking()), '1';
insert into res select 'tatuador vê a própria avaliação', (select count(*) from public.avaliacao)::text, '1';

select count(*) filter (where obtido = esperado) as ok, count(*) as total,
       string_agg(teste || ' => ' || coalesce(obtido, 'null'), '; ') filter (where obtido is distinct from esperado) as falhas
  from res;
rollback;
