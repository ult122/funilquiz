-- Allow administrators to grant a plan without changing Mercado Pago billing.
alter table public.profiles
  add column if not exists admin_plan_override text;

alter table public.profiles
  drop constraint if exists profiles_admin_plan_override_check;
alter table public.profiles
  add constraint profiles_admin_plan_override_check
  check (admin_plan_override is null or admin_plan_override in ('free', 'pro', 'business'));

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
    or new.admin_plan_override is distinct from old.admin_plan_override
  ) then
    raise exception 'Billing and plan override fields can only be changed by the server.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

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
      and coalesce(
        p.admin_plan_override,
        case when p.billing_status = 'authorized' then p.plan else 'free' end
      ) = 'business'
  );
$$;

drop policy if exists "quiz_collaborators_owner_insert" on public.quiz_collaborators;
create policy "quiz_collaborators_owner_insert"
  on public.quiz_collaborators for insert to authenticated
  with check (
    owner_user_id = auth.uid()
    and exists (
      select 1 from public.quizzes q
      join public.profiles p on p.id = q.user_id
      where q.id = quiz_id and q.user_id = auth.uid()
        and coalesce(
          p.admin_plan_override,
          case when p.billing_status = 'authorized' then p.plan else 'free' end
        ) = 'business'
    )
  );

drop policy if exists "quiz_sessions_select_by_plan" on public.quiz_sessions;
create policy "quiz_sessions_select_by_plan" on public.quiz_sessions
  for select to authenticated using (exists (
    select 1
    from public.quizzes q
    join public.profiles p on p.id = q.user_id
    where q.id = quiz_sessions.quiz_id and q.user_id = auth.uid()
      and (
        quiz_sessions.status = 'completed'
        or coalesce(
          p.admin_plan_override,
          case when p.billing_status = 'authorized' then p.plan else 'free' end
        ) in ('pro', 'business')
      )
  ));

drop policy if exists "quiz_answers_select_by_plan" on public.quiz_answers;
create policy "quiz_answers_select_by_plan" on public.quiz_answers
  for select to authenticated using (exists (
    select 1
    from public.quiz_sessions s
    join public.quizzes q on q.id = s.quiz_id
    join public.profiles p on p.id = q.user_id
    where s.id = quiz_answers.session_id and q.user_id = auth.uid()
      and (
        s.status = 'completed'
        or coalesce(
          p.admin_plan_override,
          case when p.billing_status = 'authorized' then p.plan else 'free' end
        ) in ('pro', 'business')
      )
  ));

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

  select coalesce(
    p.admin_plan_override,
    case when p.billing_status = 'authorized' then p.plan else 'free' end,
    'free'
  ) into active_plan
  from public.profiles p where p.id = owner_id for update;
  active_plan := coalesce(active_plan, 'free');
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
