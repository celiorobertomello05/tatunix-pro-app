-- =============================================================================
-- Tatunix Pro — arquivos no Supabase Storage (buckets PRIVADOS).
--
-- Versão Java: disco do servidor em uploads/estudio-<id>/, só imagem raster ou PDF,
-- 10 MB, nome UUID, download só do mesmo estúdio, foto de perfil sem SVG.
--
-- Caminhos:
--   anexos: <estudio_id>/<uuid>.<ext>       (linha correspondente em public.anexo)
--   fotos:  <estudio_id | plataforma>/<usuario_id>.<ext>
-- O app sempre usa URLs assinadas temporárias.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('anexos', 'anexos', false, 10485760, array['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']),
  ('fotos', 'fotos', false, 5242880, array['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

/** Pasta de fotos do usuário logado: o estúdio dele ou "plataforma" (SUPER_ADMIN). */
create or replace function private.pasta_fotos_atual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.estudio_atual()::text, 'plataforma');
$$;
grant execute on function private.pasta_fotos_atual() to authenticated;

/** Pode ler o anexo cujo arquivo está neste caminho? Usa a mesma regra da tabela public.anexo. */
create or replace function private.pode_ler_arquivo_anexo(p_caminho text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.anexo a
     where a.caminho = p_caminho and a.ativo
       and private.pode_acessar_anexo(a.estudio_id, a.agendamento_id, a.cliente_id, a.orcamento_id)
  );
$$;
grant execute on function private.pode_ler_arquivo_anexo(text) to authenticated;

-- Anexos: envia para a pasta do próprio estúdio; lê só se tiver acesso ao registro.
create policy anexos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'anexos'
    and (storage.foldername(name))[1] = private.estudio_atual()::text
    and private.eh_do_estudio(private.estudio_atual())
  );
create policy anexos_select on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and private.pode_ler_arquivo_anexo(name));

-- Fotos: cada um grava só a própria; vê as do mesmo estúdio (SUPER_ADMIN vê todas).
create policy fotos_escrever on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and private.acesso_liberado()
    and (storage.foldername(name))[1] = private.pasta_fotos_atual()
    and split_part(storage.filename(name), '.', 1) = auth.uid()::text
  );
create policy fotos_atualizar on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and private.acesso_liberado()
         and (storage.foldername(name))[1] = private.pasta_fotos_atual()
         and split_part(storage.filename(name), '.', 1) = auth.uid()::text)
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = private.pasta_fotos_atual()
              and split_part(storage.filename(name), '.', 1) = auth.uid()::text);
create policy fotos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and private.acesso_liberado()
         and (storage.foldername(name))[1] = private.pasta_fotos_atual()
         and split_part(storage.filename(name), '.', 1) = auth.uid()::text);
create policy fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and private.acesso_liberado()
         and (private.eh_super_admin() or (storage.foldername(name))[1] = private.pasta_fotos_atual()));
