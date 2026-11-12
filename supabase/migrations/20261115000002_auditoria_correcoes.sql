-- =============================================================================
-- Tatunix Pro — correções da auditoria de 15/11/2026 (docs/auditoria-seguranca.md).
--
--   AU-01 Sessão concluída travada: só o ADMIN altera/reabre (o tatuador inflava a comissão).
--   AU-02 Foto de perfil: foto_path só pode apontar para o arquivo da própria conta.
--   AU-03 Desempenho do RLS: auth.uid() avaliado uma vez por consulta, não por linha.
--   AU-04 Índices nas chaves estrangeiras sem índice.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- AU-01 — sessão CONCLUIDA vira registro financeiro: só o ADMIN mexe nela
-- -----------------------------------------------------------------------------
create or replace function private.travar_sessao_concluida()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'CONCLUIDO'
     and auth.uid() is not null
     and coalesce(private.perfil_atual(), '') <> 'ADMIN'
     and (new.status, new.valor, new.inicio, new.fim, new.tatuador_id, new.cliente_id, new.ativo)
         is distinct from (old.status, old.valor, old.inicio, old.fim, old.tatuador_id, old.cliente_id, old.ativo) then
    raise exception 'REGRA: sessão concluída só pode ser alterada pelo dono do estúdio.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger agendamento_travar_concluida before update on public.agendamento
  for each row execute function private.travar_sessao_concluida();

-- -----------------------------------------------------------------------------
-- AU-02 — foto_path: "<estudio_id | plataforma>/<id da própria conta>.<ext>"
-- -----------------------------------------------------------------------------
create or replace function private.proteger_campos_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and not private.eh_super_admin() then
    if new.perfil is distinct from old.perfil
       or new.estudio_id is distinct from old.estudio_id
       or new.ativo is distinct from old.ativo then
      raise exception 'REGRA: você não pode alterar perfil, estúdio ou status da conta.' using errcode = '42501';
    end if;
  end if;
  if new.foto_path is distinct from old.foto_path and new.foto_path is not null
     and new.foto_path !~ ('^' || coalesce(new.estudio_id::text, 'plataforma') || '/' || new.id::text || '\.(jpg|png|gif|webp)$') then
    raise exception 'REGRA: caminho de foto inválido.' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- AU-03 — policies com (select auth.uid()): o Postgres calcula uma vez por consulta
-- -----------------------------------------------------------------------------
drop policy perfil_usuario_select on public.perfil_usuario;
create policy perfil_usuario_select on public.perfil_usuario for select to authenticated
  using (
    id = (select auth.uid())
    or (select private.eh_super_admin())
    or (estudio_id is not null and private.eh_do_estudio(estudio_id))
  );

drop policy perfil_usuario_update_proprio on public.perfil_usuario;
create policy perfil_usuario_update_proprio on public.perfil_usuario for update to authenticated
  using (id = (select auth.uid()) and (select private.acesso_liberado()))
  with check (id = (select auth.uid()));

drop policy tatuador_select on public.tatuador;
create policy tatuador_select on public.tatuador for select to authenticated
  using (private.eh_admin_do(estudio_id) or (private.eh_do_estudio(estudio_id) and usuario_id = (select auth.uid())));

drop policy notificacao_select on public.notificacao;
create policy notificacao_select on public.notificacao for select to authenticated
  using (usuario_destinatario_id = (select auth.uid()) and (select private.acesso_liberado()));

drop policy notificacao_update on public.notificacao;
create policy notificacao_update on public.notificacao for update to authenticated
  using (usuario_destinatario_id = (select auth.uid()) and (select private.acesso_liberado()))
  with check (usuario_destinatario_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- AU-04 — índices das chaves estrangeiras
-- -----------------------------------------------------------------------------
create index if not exists anexo_estudio_idx on public.anexo (estudio_id);
create index if not exists anexo_agendamento_idx on public.anexo (agendamento_id) where agendamento_id is not null;
create index if not exists anexo_cliente_idx on public.anexo (cliente_id) where cliente_id is not null;
create index if not exists anexo_orcamento_idx on public.anexo (orcamento_id) where orcamento_id is not null;
create index if not exists avaliacao_estudio_idx on public.avaliacao (estudio_id);
create index if not exists item_estoque_estudio_idx on public.item_estoque (estudio_id) where ativo;
