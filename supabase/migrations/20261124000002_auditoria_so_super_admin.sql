-- O log de auditoria passa a ser só do SUPER_ADMIN.
-- Motivo: a banca de 24/11/2026 achou que o ADMIN não vê mais a tela de Auditoria
-- no app Flutter, mas ainda consegue ler o log pela API (política abaixo).
--
-- O app React Native também tirou a Auditoria do menu do ADMIN (navegacao.ts).
--

-- Troca a política de leitura: antes era SUPER_ADMIN OU admin do estúdio
drop policy if exists log_auditoria_select on public.log_auditoria;

create policy log_auditoria_select on public.log_auditoria
  for select to authenticated
  using (private.eh_super_admin());

-- Como desfazer (volta à regra anterior):
-- drop policy if exists log_auditoria_select on public.log_auditoria;
-- create policy log_auditoria_select on public.log_auditoria
--   for select to authenticated
--   using (private.eh_super_admin() or (estudio_id is not null and private.eh_admin_do(estudio_id)));
