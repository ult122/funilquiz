-- Restrict SECURITY DEFINER RPCs. PostgreSQL grants EXECUTE to PUBLIC by default.
revoke all on function public.mark_abandoned_sessions(uuid) from public, anon, authenticated;
grant execute on function public.mark_abandoned_sessions(uuid) to service_role;

revoke all on function public.increment_quiz_views(uuid) from public, anon, authenticated;
grant execute on function public.increment_quiz_views(uuid) to service_role;

-- Authenticated quiz owners can update abandonment state only for their own quiz.
create or replace function public.mark_abandoned_sessions_for_owner(p_quiz_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected_rows integer;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.quizzes q
    where q.id = p_quiz_id and q.user_id = auth.uid()
  ) then
    raise exception 'Not authorized to update sessions for this quiz.'
      using errcode = '42501';
  end if;

  update public.quiz_sessions s
  set status = 'abandoned', abandoned_at = pg_catalog.now()
  from public.quizzes q
  where s.quiz_id = q.id
    and s.quiz_id = p_quiz_id
    and s.status in ('started', 'in_progress')
    and s.last_activity_at < pg_catalog.now() - pg_catalog.make_interval(mins => q.inactivity_timeout_minutes);

  get diagnostics affected_rows = row_count;
  return affected_rows;
end;
$$;

revoke all on function public.mark_abandoned_sessions_for_owner(uuid) from public, anon;
grant execute on function public.mark_abandoned_sessions_for_owner(uuid) to authenticated;

-- A public bucket serves known object URLs without SELECT policy checks. Keep
-- object listing private so anonymous clients cannot enumerate every upload.
drop policy if exists "quiz_assets_public_read" on storage.objects;

update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'quiz-assets';

-- Durable fixed-window rate limiting for unauthenticated public session endpoints.
create table if not exists public.public_api_rate_limits (
  key_hash text primary key check (key_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0)
);
alter table public.public_api_rate_limits enable row level security;
revoke all on public.public_api_rate_limits from public, anon, authenticated;
grant all on public.public_api_rate_limits to service_role;

create or replace function public.consume_public_api_rate_limit(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_count integer;
begin
  if p_key_hash !~ '^[a-f0-9]{64}$' or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate limit parameters.' using errcode = '22023';
  end if;

  insert into public.public_api_rate_limits as limits (key_hash, window_started_at, request_count)
  values (p_key_hash, pg_catalog.now(), 1)
  on conflict (key_hash) do update
  set request_count = case
        when limits.window_started_at <= pg_catalog.now() - pg_catalog.make_interval(secs => p_window_seconds) then 1
        else limits.request_count + 1
      end,
      window_started_at = case
        when limits.window_started_at <= pg_catalog.now() - pg_catalog.make_interval(secs => p_window_seconds) then pg_catalog.now()
        else limits.window_started_at
      end
  returning request_count into current_count;

  -- Opportunistically expire old keys so this table stays bounded over time.
  delete from public.public_api_rate_limits
  where window_started_at < pg_catalog.now() - interval '1 day';

  return current_count <= p_limit;
end;
$$;
revoke all on function public.consume_public_api_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_public_api_rate_limit(text, integer, integer) to service_role;
