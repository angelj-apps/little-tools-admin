-- Little Tools Admin: grant/revoke superadmin access by email.
-- Run in the same Supabase project as hw1, after supabase/admin.sql.

create table if not exists public.admin_emails (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.admin_emails enable row level security;

drop policy if exists "Superadmins read admin emails" on public.admin_emails;
create policy "Superadmins read admin emails"
  on public.admin_emails for select
  to authenticated
  using (public.is_superadmin());

drop policy if exists "Superadmins insert admin emails" on public.admin_emails;
create policy "Superadmins insert admin emails"
  on public.admin_emails for insert
  to authenticated
  with check (public.is_superadmin());

drop policy if exists "Superadmins update admin emails" on public.admin_emails;
create policy "Superadmins update admin emails"
  on public.admin_emails for update
  to authenticated
  using (public.is_superadmin())
  with check (public.is_superadmin());

drop policy if exists "Superadmins delete admin emails" on public.admin_emails;
create policy "Superadmins delete admin emails"
  on public.admin_emails for delete
  to authenticated
  using (public.is_superadmin());

grant select, insert, update, delete on table public.admin_emails to authenticated;

create or replace function public.normalize_admin_email(raw text)
returns text
language sql
immutable
as $$
  select lower(trim(raw));
$$;

create or replace function public.protect_superadmin_flag()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_email text;
begin
  if tg_op = 'INSERT' then
    select public.normalize_admin_email(u.email)
      into user_email
    from auth.users u
    where u.id = new.id;

    if user_email is not null
       and exists (select 1 from public.admin_emails ae where ae.email = user_email) then
      new.is_superadmin := true;
    elsif not public.is_superadmin() then
      new.is_superadmin := false;
    end if;
    return new;
  end if;

  if new.is_superadmin is not distinct from old.is_superadmin then
    return new;
  end if;

  if public.is_superadmin() then
    return new;
  end if;

  select public.normalize_admin_email(u.email)
    into user_email
  from auth.users u
  where u.id = new.id;

  if new.id = auth.uid()
     and new.is_superadmin = true
     and user_email is not null
     and exists (select 1 from public.admin_emails ae where ae.email = user_email) then
    return new;
  end if;

  new.is_superadmin := old.is_superadmin;
  return new;
end;
$$;

drop trigger if exists protect_superadmin_flag on public.profiles;
create trigger protect_superadmin_flag
  before insert or update on public.profiles
  for each row
  execute procedure public.protect_superadmin_flag();

create or replace function public.claim_admin_access()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  user_email text;
begin
  if uid is null then
    return false;
  end if;

  select public.normalize_admin_email(u.email)
    into user_email
  from auth.users u
  where u.id = uid;

  if user_email is not null
     and exists (select 1 from public.admin_emails ae where ae.email = user_email) then
    insert into public.profiles (id, is_superadmin)
    values (uid, true)
    on conflict (id) do update
      set is_superadmin = true;
    return true;
  end if;

  return coalesce(
    (select p.is_superadmin from public.profiles p where p.id = uid),
    false
  );
end;
$$;

create or replace function public.grant_admin_access(target_email text, target_notes text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text := public.normalize_admin_email(target_email);
  uid uuid;
begin
  if not public.is_superadmin() then
    raise exception 'Only superadmins can grant admin access.';
  end if;

  if normalized is null or position('@' in normalized) = 0 then
    raise exception 'Enter a valid email.';
  end if;

  insert into public.admin_emails (email, notes)
  values (normalized, nullif(trim(target_notes), ''))
  on conflict (email) do update
    set notes = coalesce(excluded.notes, public.admin_emails.notes);

  select u.id into uid
  from auth.users u
  where public.normalize_admin_email(u.email) = normalized;

  if uid is null then
    return 'pending';
  end if;

  insert into public.profiles (id, is_superadmin)
  values (uid, true)
  on conflict (id) do update
    set is_superadmin = true;

  return 'granted';
end;
$$;

create or replace function public.revoke_admin_access(target_email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text := public.normalize_admin_email(target_email);
  uid uuid;
  current_email text;
  remaining integer;
begin
  if not public.is_superadmin() then
    raise exception 'Only superadmins can revoke admin access.';
  end if;

  select public.normalize_admin_email(u.email)
    into current_email
  from auth.users u
  where u.id = auth.uid();

  if current_email = normalized then
    raise exception 'You cannot remove your own admin access.';
  end if;

  select count(*) into remaining
  from public.profiles
  where is_superadmin = true;

  select u.id into uid
  from auth.users u
  where public.normalize_admin_email(u.email) = normalized;

  if uid is not null
     and exists (select 1 from public.profiles p where p.id = uid and p.is_superadmin)
     and remaining <= 1 then
    raise exception 'Keep at least one superadmin.';
  end if;

  delete from public.admin_emails where email = normalized;

  if uid is not null then
    update public.profiles
      set is_superadmin = false
      where id = uid;
  end if;

  return 'revoked';
end;
$$;

create or replace function public.list_admin_access()
returns table (
  email text,
  notes text,
  user_id uuid,
  first_name text,
  last_name text,
  is_superadmin boolean,
  signed_in boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_superadmin() then
    raise exception 'Only superadmins can list admin access.';
  end if;

  return query
  with listed as (
    select
      ae.email,
      ae.notes,
      u.id as user_id,
      p.first_name,
      p.last_name,
      coalesce(p.is_superadmin, false) as is_superadmin,
      (u.id is not null) as signed_in
    from public.admin_emails ae
    left join auth.users u
      on public.normalize_admin_email(u.email) = ae.email
    left join public.profiles p
      on p.id = u.id
  ),
  extras as (
    select
      public.normalize_admin_email(u.email) as email,
      null::text as notes,
      u.id as user_id,
      p.first_name,
      p.last_name,
      true as is_superadmin,
      true as signed_in
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.is_superadmin = true
      and public.normalize_admin_email(u.email) is not null
      and not exists (
        select 1 from public.admin_emails ae
        where ae.email = public.normalize_admin_email(u.email)
      )
  )
  select * from listed
  union all
  select * from extras
  order by 1;
end;
$$;

revoke all on function public.normalize_admin_email(text) from public;
revoke all on function public.claim_admin_access() from public;
revoke all on function public.grant_admin_access(text, text) from public;
revoke all on function public.revoke_admin_access(text) from public;
revoke all on function public.list_admin_access() from public;

grant execute on function public.claim_admin_access() to authenticated;
grant execute on function public.grant_admin_access(text, text) to authenticated;
grant execute on function public.revoke_admin_access(text) to authenticated;
grant execute on function public.list_admin_access() to authenticated;

-- Keep current superadmins on the allow list.
insert into public.admin_emails (email)
select distinct public.normalize_admin_email(u.email)
from public.profiles p
join auth.users u on u.id = p.id
where p.is_superadmin = true
  and public.normalize_admin_email(u.email) is not null
on conflict (email) do nothing;
