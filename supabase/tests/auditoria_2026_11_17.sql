-- =============================================================================
-- Auditoria de 17/11/2026 — AU-07: privilégio mínimo nas funções do esquema private.
-- Roda numa transação desfeita no fim. Resultado esperado: "ok" true em todas as linhas.
-- =============================================================================
begin;

create temp table res (teste text, obtido text, esperado text) on commit drop;

insert into res values
  ('private: nenhuma função executável por PUBLIC',
   (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private'
       and exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                    where a.grantee = 0 and a.privilege_type = 'EXECUTE'))::text, '0'),
  ('private: anon não executa nenhuma função',
   (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'EXECUTE'))::text, '0'),
  ('private: anon sem USAGE no esquema', has_schema_privilege('anon', 'private', 'USAGE')::text, 'false'),
  ('private: authenticated mantém as auxiliares das policies',
   (select count(*) from unnest(array['tatuador_atual', 'pode_acessar_anexo', 'pode_ler_arquivo_anexo', 'pasta_fotos_atual', 'exigir_admin']) f
     where has_function_privilege('authenticated', (select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                                                     where n.nspname = 'private' and p.proname = f limit 1), 'EXECUTE'))::text, '5');

select teste, obtido = esperado as ok, obtido, esperado from res;
rollback;
