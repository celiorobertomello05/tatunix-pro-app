-- =============================================================================
-- Tatunix Pro — verificação em duas etapas (TOTP) OPCIONAL.
--
-- Antes: exigida de todo perfil (20261115000001), então apagar o fator no Supabase
-- só fazia o app pedir um novo cadastro. Agora cada pessoa decide em Configurações.
--
-- Regra: quem tem um autenticador CONFIRMADO precisa da sessão aal2 (o código).
-- Quem não ativou entra só com a senha. Remover o fator (pelo app, pelo
-- "resetar MFA" ou direto no Supabase) volta a conta para login só com senha.
-- O Supabase só deixa remover um fator confirmado numa sessão aal2, então quem
-- tem apenas a senha não consegue desligar o MFA de outra pessoa.
-- =============================================================================
create or replace function private.mfa_exigido()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from auth.mfa_factors f
     where f.user_id = auth.uid()
       and f.status = 'verified'
  );
$$;

revoke all on function private.mfa_exigido() from public;
grant execute on function private.mfa_exigido() to authenticated;
