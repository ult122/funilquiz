-- ============================================================================
-- Migration 001: Schema inicial da Plataforma SaaS de Quizzes
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Perfis de usuários (espelho de auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  plan text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Quizzes (metadados, tema e configurações de rascunho)
-- ----------------------------------------------------------------------------
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  slug text not null unique,
  description text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_version_id uuid null,
  theme_config jsonb not null default '{}'::jsonb,
  settings_config jsonb not null default '{}'::jsonb,
  views_count bigint not null default 0,
  inactivity_timeout_minutes integer not null default 30 check (inactivity_timeout_minutes >= 1 and inactivity_timeout_minutes <= 10080),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_quizzes_user_id on public.quizzes(user_id);
create index if not exists idx_quizzes_slug on public.quizzes(slug);
create index if not exists idx_quizzes_status on public.quizzes(status);

-- ----------------------------------------------------------------------------
-- 3. Perguntas do Quiz (estado editável em rascunho)
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  position integer not null default 0,
  type text not null check (
    type in (
      'single_choice',
      'multiple_choice',
      'short_text',
      'long_text',
      'name',
      'email',
      'phone',
      'number',
      'date',
      'rating',
      'image_question',
      'image_choice'
    )
  ),
  title text not null,
  description text,
  required boolean not null default true,
  media_url text,
  validation_config jsonb not null default '{}'::jsonb,
  appearance_config jsonb not null default '{}'::jsonb,
  behavior_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_quiz_questions_quiz_pos on public.quiz_questions(quiz_id, position);

-- ----------------------------------------------------------------------------
-- 4. Alternativas das Perguntas
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  position integer not null default 0,
  label text not null,
  value text not null,
  image_url text,
  score integer not null default 0,
  next_question_id uuid null references public.quiz_questions(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_quiz_options_question_pos on public.quiz_options(question_id, position);

-- ----------------------------------------------------------------------------
-- 5. Versões Publicadas (snapshots imutáveis para o renderizador público)
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_versions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  version_number integer not null,
  snapshot jsonb not null,
  published_at timestamptz not null default now(),
  unique (quiz_id, version_number)
);

create index if not exists idx_quiz_versions_quiz on public.quiz_versions(quiz_id, version_number desc);

-- FK circular quizzes.published_version_id -> quiz_versions.id
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'fk_quizzes_published_version'
  ) then
    alter table public.quizzes
      add constraint fk_quizzes_published_version
      foreign key (published_version_id)
      references public.quiz_versions(id)
      on delete set null;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 6. Sessões de Participação (captação de leads parciais e completos)
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  version_id uuid references public.quiz_versions(id) on delete set null,
  resume_token uuid not null unique default gen_random_uuid(),
  status text not null default 'started' check (status in ('started', 'in_progress', 'completed', 'abandoned')),
  current_question_id uuid null,
  respondent_name text,
  respondent_email text,
  respondent_phone text,
  consent_given boolean not null default false,
  consent_at timestamptz,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_term text,
  utm_content text,
  referrer text,
  user_agent text,
  answered_count integer not null default 0,
  total_questions integer not null default 0,
  started_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  completed_at timestamptz,
  abandoned_at timestamptz
);

create index if not exists idx_quiz_sessions_quiz_status on public.quiz_sessions(quiz_id, status);
create index if not exists idx_quiz_sessions_resume_token on public.quiz_sessions(resume_token);
create index if not exists idx_quiz_sessions_activity on public.quiz_sessions(status, last_activity_at);

-- ----------------------------------------------------------------------------
-- 7. Respostas Individuais (upsert idempotente por session_id + question_id)
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  question_id uuid not null,
  question_title_snapshot text not null,
  question_type text not null,
  answer_value jsonb not null,
  answer_text text,
  answered_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, question_id)
);

create index if not exists idx_quiz_answers_session on public.quiz_answers(session_id);

-- ----------------------------------------------------------------------------
-- 8. Integrações (preparado para Fase 2 e Fase 3)
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_integrations (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  provider text not null check (provider in ('meta_pixel', 'ga4', 'gtm', 'google_sheets', 'openai', 'anthropic')),
  is_enabled boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (quiz_id, provider)
);

-- ----------------------------------------------------------------------------
-- 9. Histórico de Auditoria / Publicações
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_history (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_quiz_history_quiz on public.quiz_history(quiz_id, created_at desc);

-- ============================================================================
-- Funções e Triggers
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists trg_quizzes_updated_at on public.quizzes;
create trigger trg_quizzes_updated_at
before update on public.quizzes
for each row execute function public.set_updated_at();

drop trigger if exists trg_quiz_questions_updated_at on public.quiz_questions;
create trigger trg_quiz_questions_updated_at
before update on public.quiz_questions
for each row execute function public.set_updated_at();

drop trigger if exists trg_quiz_answers_updated_at on public.quiz_answers;
create trigger trg_quiz_answers_updated_at
before update on public.quiz_answers
for each row execute function public.set_updated_at();

drop trigger if exists trg_quiz_integrations_updated_at on public.quiz_integrations;
create trigger trg_quiz_integrations_updated_at
before update on public.quiz_integrations
for each row execute function public.set_updated_at();

-- Cria perfil automaticamente quando um novo usuário se cadastra no Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Incrementa visualizações de forma atômica
create or replace function public.increment_quiz_views(p_quiz_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.quizzes
  set views_count = views_count + 1
  where id = p_quiz_id and status = 'published';
end;
$$;

-- Marca sessões inativas como abandonadas sem depender de beforeunload
create or replace function public.mark_abandoned_sessions(p_quiz_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  affected_rows integer;
begin
  update public.quiz_sessions s
  set
    status = 'abandoned',
    abandoned_at = now()
  from public.quizzes q
  where s.quiz_id = q.id
    and (p_quiz_id is null or s.quiz_id = p_quiz_id)
    and s.status in ('started', 'in_progress')
    and s.last_activity_at < now() - make_interval(mins => q.inactivity_timeout_minutes);

  get diagnostics affected_rows = row_count;
  return affected_rows;
end;
$$;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_options enable row level security;
alter table public.quiz_versions enable row level security;
alter table public.quiz_sessions enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.quiz_integrations enable row level security;
alter table public.quiz_history enable row level security;

-- Profiles: usuário lê e edita apenas o próprio perfil
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Quizzes: apenas o criador gerencia seus quizzes
drop policy if exists "quizzes_all_own" on public.quizzes;
create policy "quizzes_all_own" on public.quizzes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Quiz Questions: apenas o dono do quiz
drop policy if exists "quiz_questions_all_own" on public.quiz_questions;
create policy "quiz_questions_all_own" on public.quiz_questions
  for all
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_questions.quiz_id and q.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_questions.quiz_id and q.user_id = auth.uid()
    )
  );

-- Quiz Options: apenas o dono do quiz
drop policy if exists "quiz_options_all_own" on public.quiz_options;
create policy "quiz_options_all_own" on public.quiz_options
  for all
  using (
    exists (
      select 1
      from public.quiz_questions qq
      join public.quizzes q on q.id = qq.quiz_id
      where qq.id = quiz_options.question_id and q.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.quiz_questions qq
      join public.quizzes q on q.id = qq.quiz_id
      where qq.id = quiz_options.question_id and q.user_id = auth.uid()
    )
  );

-- Quiz Versions: apenas o dono lê/cria (público lê via Route Handler/Server usando service_role)
drop policy if exists "quiz_versions_all_own" on public.quiz_versions;
create policy "quiz_versions_all_own" on public.quiz_versions
  for all
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_versions.quiz_id and q.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_versions.quiz_id and q.user_id = auth.uid()
    )
  );

-- Quiz Sessions: apenas o dono do quiz lê/exclui; público interage via API validada por resume_token
drop policy if exists "quiz_sessions_select_own" on public.quiz_sessions;
create policy "quiz_sessions_select_own" on public.quiz_sessions
  for select
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_sessions.quiz_id and q.user_id = auth.uid()
    )
  );

drop policy if exists "quiz_sessions_delete_own" on public.quiz_sessions;
create policy "quiz_sessions_delete_own" on public.quiz_sessions
  for delete
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_sessions.quiz_id and q.user_id = auth.uid()
    )
  );

-- Quiz Answers: apenas o dono do quiz lê/exclui
drop policy if exists "quiz_answers_select_own" on public.quiz_answers;
create policy "quiz_answers_select_own" on public.quiz_answers
  for select
  using (
    exists (
      select 1
      from public.quiz_sessions s
      join public.quizzes q on q.id = s.quiz_id
      where s.id = quiz_answers.session_id and q.user_id = auth.uid()
    )
  );

drop policy if exists "quiz_answers_delete_own" on public.quiz_answers;
create policy "quiz_answers_delete_own" on public.quiz_answers
  for delete
  using (
    exists (
      select 1
      from public.quiz_sessions s
      join public.quizzes q on q.id = s.quiz_id
      where s.id = quiz_answers.session_id and q.user_id = auth.uid()
    )
  );

-- Quiz Integrations: apenas o dono
drop policy if exists "quiz_integrations_all_own" on public.quiz_integrations;
create policy "quiz_integrations_all_own" on public.quiz_integrations
  for all
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_integrations.quiz_id and q.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_integrations.quiz_id and q.user_id = auth.uid()
    )
  );

-- Quiz History: apenas o dono
drop policy if exists "quiz_history_all_own" on public.quiz_history;
create policy "quiz_history_all_own" on public.quiz_history
  for all
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_history.quiz_id and q.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_history.quiz_id and q.user_id = auth.uid()
    )
  );
