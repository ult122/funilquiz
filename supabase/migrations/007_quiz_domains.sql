alter table public.quizzes
  add column if not exists subdomain text;

create or replace function public.generate_quiz_subdomain(
  p_slug text,
  p_quiz_id uuid
)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  label text;
  suffix text;
begin
  label := trim(both '-' from regexp_replace(lower(coalesce(p_slug, 'quiz')), '[^a-z0-9-]+', '-', 'g'));
  if label = '' then
    label := 'quiz';
  end if;

  if length(label) > 63 or label in (
    'admin', 'api', 'app', 'dashboard', 'login', 'mail', 'support', 'status', 'www'
  ) then
    suffix := substr(replace(p_quiz_id::text, '-', ''), 1, 8);
    label := trim(trailing '-' from left(label, 54)) || '-' || suffix;
  end if;

  return label;
end;
$$;

update public.quizzes
set subdomain = public.generate_quiz_subdomain(slug, id)
where subdomain is null;

alter table public.quizzes
  alter column subdomain set not null;

create unique index if not exists idx_quizzes_subdomain
  on public.quizzes(subdomain);

create or replace function public.set_quiz_subdomain()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.subdomain := public.generate_quiz_subdomain(new.slug, new.id);
  return new;
end;
$$;

drop trigger if exists trg_quizzes_subdomain on public.quizzes;
create trigger trg_quizzes_subdomain
before insert or update of slug on public.quizzes
for each row execute function public.set_quiz_subdomain();

create table if not exists public.quiz_domains (
  quiz_id uuid primary key references public.quizzes(id) on delete cascade,
  hostname text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'active')),
  verification jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.quiz_domains enable row level security;

drop policy if exists "quiz_domains_all_own" on public.quiz_domains;
create policy "quiz_domains_all_own" on public.quiz_domains
  for all
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_domains.quiz_id and q.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_domains.quiz_id and q.user_id = auth.uid()
    )
  );

grant select, insert, update, delete on table public.quiz_domains
  to authenticated, service_role;

drop trigger if exists trg_quiz_domains_updated_at on public.quiz_domains;
create trigger trg_quiz_domains_updated_at
before update on public.quiz_domains
for each row execute function public.set_updated_at();
