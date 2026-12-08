-- Separate administrator and customer accounts, with server-managed access fields.
alter table public.profiles
  add column if not exists role text not null default 'customer',
  add column if not exists account_status text not null default 'active';

alter table public.profiles
  drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('customer', 'administrator'));

alter table public.profiles
  drop constraint if exists profiles_account_status_check;
alter table public.profiles
  add constraint profiles_account_status_check
  check (account_status in ('active', 'suspended'));

create index if not exists idx_profiles_role_status
  on public.profiles(role, account_status);

create or replace function public.protect_profile_access_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated')
    and (
      new.role is distinct from old.role
      or new.account_status is distinct from old.account_status
      or new.plan is distinct from old.plan
    )
  then
    raise exception 'Role, account status, and plan can only be changed by an administrator.'
      using errcode = '42501';
  end if;

  if old.role = 'administrator'
    and old.account_status = 'active'
    and (new.role <> 'administrator' or new.account_status <> 'active')
  then
    perform pg_advisory_xact_lock(728130941);
    if not exists (
      select 1
      from public.profiles p
      where p.id <> old.id
        and p.role = 'administrator'
        and p.account_status = 'active'
    ) then
      raise exception 'At least one active administrator must remain.'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_access_fields on public.profiles;
create trigger trg_protect_profile_access_fields
before update on public.profiles
for each row execute function public.protect_profile_access_fields();
