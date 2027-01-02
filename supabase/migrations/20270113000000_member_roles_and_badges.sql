-- Badges beside names: admins, moderators, and authors a moderator verified.

-- An admin is a moderator who can also choose the moderators, so every check
-- that lets moderators in lets admins in too. Admins themselves are only ever
-- chosen directly in the database.
alter table public.review_moderators
  add column is_admin boolean not null default false;

create table public.verified_writers (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Only reached through the functions below.
alter table public.verified_writers enable row level security;
revoke all privileges on table public.verified_writers
  from public, anon, authenticated;

create or replace function public.member_badges()
returns table (username text, badge text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, b.badge
  from (
    select m.user_id, case when m.is_admin then 'admin' else 'mod' end as badge
    from public.review_moderators m
    union all
    select w.user_id, 'writer' from public.verified_writers w
  ) b
  join public.profiles p on p.id = b.user_id
  order by b.badge, p.username;
$$;

revoke all on function public.member_badges() from public;
grant execute on function public.member_badges() to anon, authenticated;

create or replace function public.set_moderator(
  p_user_id uuid,
  p_moderator boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.review_moderators rm
    where rm.user_id = (select auth.uid()) and rm.is_admin
  ) then
    raise exception 'Only an admin can choose moderators'
      using errcode = '42501';
  end if;

  if p_moderator then
    insert into public.review_moderators (user_id)
    values (p_user_id)
    on conflict (user_id) do nothing;
  else
    delete from public.review_moderators rm
    where rm.user_id = p_user_id and not rm.is_admin;
  end if;
end;
$$;

revoke all on function public.set_moderator(uuid, boolean) from public, anon;
grant execute on function public.set_moderator(uuid, boolean)
  to authenticated;

create or replace function public.set_writer_badge(
  p_user_id uuid,
  p_writer boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.review_moderators rm
    where rm.user_id = (select auth.uid())
  ) then
    raise exception 'Only a moderator can verify writers'
      using errcode = '42501';
  end if;

  if p_user_id = (select auth.uid()) then
    raise exception 'Another moderator must verify you'
      using errcode = '42501';
  end if;

  if p_writer then
    insert into public.verified_writers (user_id, verified_by)
    values (p_user_id, (select auth.uid()))
    on conflict (user_id) do nothing;
  else
    delete from public.verified_writers w where w.user_id = p_user_id;
  end if;
end;
$$;

revoke all on function public.set_writer_badge(uuid, boolean)
  from public, anon;
grant execute on function public.set_writer_badge(uuid, boolean)
  to authenticated;
