-- =============================================================================
-- Auditoria de 17/11/2026 — AU-07: privilégio mínimo nas funções do esquema private.
--
-- As funções de private foram criadas com o padrão do Postgres (EXECUTE para PUBLIC).
-- O anon não tem USAGE no esquema, então não chegava a elas; ainda assim, ninguém além
-- de quem precisa deve poder executá-las:
--   - funções de trigger: o Postgres não confere EXECUTE quando o trigger dispara;
--   - funções auxiliares das policies e RPCs: só authenticated (e service_role).
-- Nenhum comportamento muda para quem está logado.
-- =============================================================================

-- Funções de trigger: ninguém precisa chamá-las diretamente.
revoke execute on function
  private.fixar_estudio_id(),
  private.notificar_agendamento(),
  private.proteger_campos_estudio(),
  private.proteger_campos_perfil(),
  private.tocar_atualizado_em(),
  private.travar_sessao_concluida(),
  private.trigger_auditoria(),
  private.validar_agendamento(),
  private.validar_anexo(),
  private.validar_anexo_orcamento(),
  private.validar_avaliacao(),
  private.validar_limite_tatuadores()
from public;

-- Auxiliares usadas por policies, RPCs e triggers: só para contas logadas e o servidor.
revoke execute on function
  private.data_hora_br(timestamptz),
  private.exigir_admin(),
  private.inicio_dia_sp(date),
  private.limite_padrao_do_tier(text),
  private.pasta_fotos_atual(),
  private.pode_acessar_anexo(uuid, uuid, uuid, uuid),
  private.pode_ler_arquivo_anexo(text),
  private.tatuador_atual()
from public;

grant execute on function
  private.data_hora_br(timestamptz),
  private.exigir_admin(),
  private.inicio_dia_sp(date),
  private.limite_padrao_do_tier(text),
  private.pasta_fotos_atual(),
  private.pode_acessar_anexo(uuid, uuid, uuid, uuid),
  private.pode_ler_arquivo_anexo(text),
  private.tatuador_atual()
to authenticated, service_role;

-- Funções novas em private também nascem sem EXECUTE para PUBLIC.
alter default privileges for role postgres in schema private revoke execute on functions from public;
