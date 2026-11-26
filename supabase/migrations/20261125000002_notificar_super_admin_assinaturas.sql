-- =============================================================================
-- Sino do SUPER_ADMIN: avisa novo cadastro de assinante e assinatura paga.
-- O trigger roda no servidor (security definer); o app só lê as próprias notificações (RLS).
-- =============================================================================

alter table public.notificacao drop constraint if exists notificacao_referencia_tipo_check;
alter table public.notificacao add constraint notificacao_referencia_tipo_check
  check (referencia_tipo = any (array['ORCAMENTO', 'AGENDAMENTO', 'ASSINATURA']));

create or replace function private.notificar_super_admin_assinatura()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estudio text;
  v_tipo text;
  v_msg text;
begin
  select e.nome into v_estudio from public.estudio e where e.id = new.estudio_id;

  if tg_op = 'INSERT' then
    v_tipo := 'NOVO_ASSINANTE';
    v_msg := format('Nova conta cadastrada: %s (plano %s), aguardando pagamento.', coalesce(v_estudio, 'estúdio'), new.tier);
  elsif new.status = 'PAGA' and old.status is distinct from 'PAGA' then
    v_tipo := 'ASSINATURA_PAGA';
    v_msg := format('Nova assinatura paga: %s (plano %s, R$ %s).', coalesce(v_estudio, 'estúdio'), new.tier,
                    replace(to_char(new.valor, 'FM999G990D00'), '.', ','));
  else
    return new;
  end if;

  insert into public.notificacao (usuario_destinatario_id, tipo, mensagem, referencia_id, referencia_tipo)
  select p.id, v_tipo, left(v_msg, 300), new.id, 'ASSINATURA'
  from public.perfil_usuario p
  where p.perfil = 'SUPER_ADMIN';

  return new;
end;
$$;

revoke all on function private.notificar_super_admin_assinatura() from public, anon, authenticated;

drop trigger if exists assinatura_notificar_super_admin on public.assinatura;
create trigger assinatura_notificar_super_admin
  after insert or update of status on public.assinatura
  for each row execute function private.notificar_super_admin_assinatura();
