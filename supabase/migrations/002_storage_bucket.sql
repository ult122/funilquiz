-- ============================================================================
-- Migration 002: Storage Bucket e Políticas para Imagens dos Quizzes
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'quiz-assets',
  'quiz-assets',
  true,
  5242880, -- 5 MB por arquivo
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Leitura pública das imagens dos quizzes
drop policy if exists "quiz_assets_public_read" on storage.objects;
create policy "quiz_assets_public_read"
  on storage.objects for select
  using (bucket_id = 'quiz-assets');

-- Upload restrito à pasta do usuário autenticado: {user_id}/...
drop policy if exists "quiz_assets_auth_insert" on storage.objects;
create policy "quiz_assets_auth_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'quiz-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "quiz_assets_auth_update" on storage.objects;
create policy "quiz_assets_auth_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'quiz-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "quiz_assets_auth_delete" on storage.objects;
create policy "quiz_assets_auth_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'quiz-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
