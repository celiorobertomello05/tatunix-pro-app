-- =============================================================================
-- Tatunix Pro — notificações em tempo real.
-- O Realtime respeita o RLS: cada usuário só recebe as próprias notificações
-- (policy notificacao_select).
-- =============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notificacao'
  ) then
    alter publication supabase_realtime add table public.notificacao;
  end if;
end;
$$;
