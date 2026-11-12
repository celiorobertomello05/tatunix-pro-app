-- =============================================================================
-- Tatunix Pro — apoio à Edge Function "contas" (criar estúdio/admin, acesso de
-- tatuador, resetar senha, desligar/reativar tatuador).
--
-- Estas funções só podem ser chamadas pela service_role (dentro da Edge Function).
-- A Edge Function confere quem está pedindo (perfil, estúdio, MFA) antes de chamá-las.
-- =============================================================================

/** Encerra todas as sessões de um usuário (o refresh token deixa de valer na hora). */
create or replace function public.servidor_encerrar_sessoes(p_usuario_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.sessions where user_id = p_usuario_id;
$$;

/** Registra no log de auditoria uma ação feita pelo servidor em nome de alguém. */
create or replace function public.servidor_registrar_auditoria(
  p_usuario_id uuid, p_perfil text, p_estudio_id uuid, p_acao text, p_tabela text, p_registro_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.log_auditoria (usuario_id, perfil, estudio_id, acao, tabela, registro_id)
  values (p_usuario_id, p_perfil, p_estudio_id, p_acao, p_tabela, p_registro_id);
$$;

/**
 * Cria o estúdio com a licença inicial: início hoje, vencimento conforme a periodicidade
 * e limite de tatuadores padrão do tier (ou o informado, para tatuadores extras).
 */
create or replace function public.servidor_criar_estudio(
  p_nome text, p_email text, p_telefone text, p_tier text, p_periodicidade text, p_limite integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_periodo text := upper(trim(p_periodicidade));
begin
  if v_periodo not in ('MENSAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL') then
    raise exception 'REGRA: periodicidade inválida. Use MENSAL, TRIMESTRAL, SEMESTRAL ou ANUAL.' using errcode = '22023';
  end if;
  insert into public.estudio (nome, email, telefone, tier, periodicidade, data_inicio, data_vencimento, limite_tatuadores)
  values (
    trim(p_nome), nullif(trim(p_email), ''), nullif(trim(p_telefone), ''), upper(p_tier), v_periodo,
    private.hoje(),
    (private.hoje() + case v_periodo when 'MENSAL' then interval '1 month' when 'TRIMESTRAL' then interval '3 months'
                                     when 'SEMESTRAL' then interval '6 months' else interval '1 year' end)::date,
    coalesce(p_limite, private.limite_padrao_do_tier(upper(p_tier)))
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.servidor_encerrar_sessoes(uuid),
  public.servidor_registrar_auditoria(uuid, text, uuid, text, text, text),
  public.servidor_criar_estudio(text, text, text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.servidor_encerrar_sessoes(uuid),
  public.servidor_registrar_auditoria(uuid, text, uuid, text, text, text),
  public.servidor_criar_estudio(text, text, text, text, text, integer)
  to service_role;

-- -----------------------------------------------------------------------------
-- ADMIN edita contato e metas do próprio estúdio (plano e licença seguem protegidos
-- pelo trigger private.proteger_campos_estudio).
-- -----------------------------------------------------------------------------
revoke update on public.estudio from authenticated;
grant update (nome, email, telefone, meta_faturamento, meta_liquido, meta_sessoes, ativo, tier, periodicidade,
              data_vencimento, limite_tatuadores)
  on public.estudio to authenticated;
