-- Subscription state is server managed. The plan field continues to hold the
-- entitlement tier and can only be changed by the service role/administrators.
alter table public.profiles
  add column if not exists billing_status text not null default 'free',
  add column if not exists billing_period_start timestamptz,
  add column if not exists billing_period_end timestamptz,
  add column if not exists pending_plan text,
  add column if not exists subscription_plan text,
  add column if not exists mp_preapproval_id text;

alter table public.profiles
  drop constraint if exists profiles_plan_check;
update public.profiles
set plan = case lower(trim(plan))
  when 'pro' then 'pro'
  when 'business' then 'business'
  else 'free'
end
where plan not in ('free', 'pro', 'business');
alter table public.profiles
  add constraint profiles_plan_check check (plan in ('free', 'pro', 'business'));
alter table public.profiles
  drop constraint if exists profiles_billing_status_check;
alter table public.profiles
  add constraint profiles_billing_status_check
  check (billing_status in ('free', 'pending', 'authorized', 'paused', 'cancelled'));
alter table public.profiles
  drop constraint if exists profiles_pending_plan_check;
alter table public.profiles
  add constraint profiles_pending_plan_check
  check (pending_plan is null or pending_plan in ('pro', 'business'));
alter table public.profiles
  drop constraint if exists profiles_subscription_plan_check;
alter table public.profiles
  add constraint profiles_subscription_plan_check
  check (subscription_plan is null or subscription_plan in ('pro', 'business'));
create unique index if not exists idx_profiles_mp_preapproval_id
  on public.profiles(mp_preapproval_id) where mp_preapproval_id is not null;

create table if not exists public.quiz_collaborators (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  owner_user_id uuid not null references public.profiles(id) on delete cascade,
  email text not null check (email = lower(trim(email))),
  created_at timestamptz not null default now(),
  unique (quiz_id, email)
);
create index if not exists idx_quiz_collaborators_email
  on public.quiz_collaborators(email);
alter table public.quiz_collaborators enable row level security;
revoke all on public.quiz_collaborators from public, anon;
grant select, insert, delete on public.quiz_collaborators to authenticated;

create or replace function public.can_edit_quiz(p_quiz_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quizzes q
    where q.id = p_quiz_id and q.user_id = auth.uid()
  ) or exists (
    select 1
    from public.quiz_collaborators c
    join public.profiles p on p.id = c.owner_user_id
    where c.quiz_id = p_quiz_id
      and c.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and p.plan = 'business'
      and p.billing_status = 'authorized'
  );
$$;
revoke all on function public.can_edit_quiz(uuid) from public, anon;
grant execute on function public.can_edit_quiz(uuid) to authenticated;

create policy "quiz_collaborators_read_own"
  on public.quiz_collaborators for select to authenticated
  using (owner_user_id = auth.uid() or email = lower(coalesce(auth.jwt() ->> 'email', '')));
create policy "quiz_collaborators_owner_insert"
  on public.quiz_collaborators for insert to authenticated
  with check (
    owner_user_id = auth.uid()
    and exists (
      select 1 from public.quizzes q
      join public.profiles p on p.id = q.user_id
      where q.id = quiz_id and q.user_id = auth.uid()
        and p.plan = 'business' and p.billing_status = 'authorized'
    )
  );
create policy "quiz_collaborators_owner_delete"
  on public.quiz_collaborators for delete to authenticated
  using (owner_user_id = auth.uid());

create or replace function public.protect_billing_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') and (
    new.billing_status is distinct from old.billing_status
    or new.billing_period_start is distinct from old.billing_period_start
    or new.billing_period_end is distinct from old.billing_period_end
    or new.pending_plan is distinct from old.pending_plan
    or new.subscription_plan is distinct from old.subscription_plan
    or new.mp_preapproval_id is distinct from old.mp_preapproval_id
  ) then
    raise exception 'Billing fields can only be changed by the server.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_protect_billing_fields on public.profiles;
create trigger trg_protect_billing_fields
before update on public.profiles
for each row execute function public.protect_billing_fields();

create or replace function public.prevent_quiz_owner_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') and new.user_id is distinct from old.user_id then
    raise exception 'Quiz ownership can only be changed by the server.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_prevent_quiz_owner_change on public.quizzes;
create trigger trg_prevent_quiz_owner_change
before update on public.quizzes
for each row execute function public.prevent_quiz_owner_change();

-- Quiz content can be edited by the owner or a Business collaborator. Participant
-- sessions and answers remain private to the quiz owner.
drop policy if exists "quizzes_all_own" on public.quizzes;
create policy "quizzes_select_editors" on public.quizzes
  for select to authenticated using (public.can_edit_quiz(id));
create policy "quizzes_update_editors" on public.quizzes
  for update to authenticated using (public.can_edit_quiz(id))
  with check (public.can_edit_quiz(id));
create policy "quizzes_delete_own" on public.quizzes
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "quiz_questions_all_own" on public.quiz_questions;
create policy "quiz_questions_all_editors" on public.quiz_questions
  for all to authenticated using (public.can_edit_quiz(quiz_id))
  with check (public.can_edit_quiz(quiz_id));

drop policy if exists "quiz_options_all_own" on public.quiz_options;
create policy "quiz_options_all_editors" on public.quiz_options
  for all to authenticated
  using (exists (
    select 1 from public.quiz_questions qq
    where qq.id = quiz_options.question_id and public.can_edit_quiz(qq.quiz_id)
  ))
  with check (exists (
    select 1 from public.quiz_questions qq
    where qq.id = quiz_options.question_id and public.can_edit_quiz(qq.quiz_id)
  ));

drop policy if exists "quiz_versions_all_own" on public.quiz_versions;
create policy "quiz_versions_all_editors" on public.quiz_versions
  for all to authenticated using (public.can_edit_quiz(quiz_id))
  with check (public.can_edit_quiz(quiz_id));

drop policy if exists "quiz_integrations_all_own" on public.quiz_integrations;
create policy "quiz_integrations_all_editors" on public.quiz_integrations
  for all to authenticated using (public.can_edit_quiz(quiz_id))
  with check (public.can_edit_quiz(quiz_id));

drop policy if exists "quiz_history_all_own" on public.quiz_history;
create policy "quiz_history_all_editors" on public.quiz_history
  for all to authenticated using (public.can_edit_quiz(quiz_id))
  with check (public.can_edit_quiz(quiz_id));

-- Enforce Free-plan privacy even when a customer calls Supabase directly.
drop policy if exists "quiz_sessions_select_own" on public.quiz_sessions;
create policy "quiz_sessions_select_by_plan" on public.quiz_sessions
  for select to authenticated using (exists (
    select 1
    from public.quizzes q
    join public.profiles p on p.id = q.user_id
    where q.id = quiz_sessions.quiz_id and q.user_id = auth.uid()
      and (
        quiz_sessions.status = 'completed'
        or (p.plan in ('pro', 'business') and p.billing_status = 'authorized')
      )
  ));

drop policy if exists "quiz_answers_select_own" on public.quiz_answers;
create policy "quiz_answers_select_by_plan" on public.quiz_answers
  for select to authenticated using (exists (
    select 1
    from public.quiz_sessions s
    join public.quizzes q on q.id = s.quiz_id
    join public.profiles p on p.id = q.user_id
    where s.id = quiz_answers.session_id and q.user_id = auth.uid()
      and (
        s.status = 'completed'
        or (p.plan in ('pro', 'business') and p.billing_status = 'authorized')
      )
  ));

-- Start sessions atomically under a profile row lock so simultaneous public
-- requests cannot exceed the monthly response allowance.
create or replace function public.start_quiz_session(
  p_quiz_id uuid,
  p_version_id uuid,
  p_consent_given boolean,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_utm_term text,
  p_utm_content text,
  p_referrer text,
  p_user_agent text
)
returns table(id uuid, resume_token uuid, started_at timestamptz, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
  active_plan text;
  monthly_limit integer;
  question_total integer;
  created public.quiz_sessions%rowtype;
begin
  select q.user_id into owner_id
  from public.quizzes q
  where q.id = p_quiz_id and q.status = 'published'
    and q.published_version_id = p_version_id;
  if owner_id is null then return; end if;

  select p.plan into active_plan
  from public.profiles p where p.id = owner_id for update;
  if active_plan not in ('pro', 'business') or not exists (
    select 1 from public.profiles p
    where p.id = owner_id and p.billing_status = 'authorized'
  ) then
    active_plan := 'free';
  end if;
  monthly_limit := case active_plan when 'pro' then 1000 when 'business' then null else 100 end;

  if monthly_limit is not null and (
    select count(*) from public.quiz_sessions s
    join public.quizzes q on q.id = s.quiz_id
    where q.user_id = owner_id
      and s.started_at >= date_trunc('month', pg_catalog.now())
      and s.started_at < date_trunc('month', pg_catalog.now()) + interval '1 month'
  ) >= monthly_limit then
    return;
  end if;

  select pg_catalog.jsonb_array_length(coalesce(v.snapshot -> 'questions', '[]'::jsonb))
    into question_total
  from public.quiz_versions v
  where v.id = p_version_id and v.quiz_id = p_quiz_id;
  if question_total is null then return; end if;

  insert into public.quiz_sessions (
    quiz_id, version_id, status, consent_given, consent_at,
    utm_source, utm_medium, utm_campaign, utm_term, utm_content,
    referrer, user_agent, total_questions, answered_count,
    started_at, last_activity_at
  ) values (
    p_quiz_id, p_version_id, 'started', p_consent_given,
    case when p_consent_given then pg_catalog.now() else null end,
    p_utm_source, p_utm_medium, p_utm_campaign, p_utm_term, p_utm_content,
    p_referrer, p_user_agent, question_total, 0, pg_catalog.now(), pg_catalog.now()
  ) returning * into created;

  return query select created.id, created.resume_token, created.started_at, created.status;
end;
$$;
revoke all on function public.start_quiz_session(uuid, uuid, boolean, text, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.start_quiz_session(uuid, uuid, boolean, text, text, text, text, text, text, text)
  to service_role;
