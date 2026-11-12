-- =============================================================================
-- Tatunix Pro — verificação em duas etapas (TOTP) obrigatória para TODOS os perfis.
--
-- Antes: só ADMIN e SUPER_ADMIN. Agora o TATUADOR também precisa da sessão aal2:
-- ele vê CPF/RG de clientes, a própria comissão e a agenda do estúdio.
-- Sem o segundo fator, todas as policies (via private.acesso_liberado) falham.
-- =============================================================================
create or replace function private.mfa_exigido()
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.perfil_atual() is not null;
$$;
