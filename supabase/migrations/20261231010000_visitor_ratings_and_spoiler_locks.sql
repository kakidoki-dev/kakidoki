-- 1. Let visitors see average ratings. Individual reviews still need an account.
grant select (average_rating, rating_count) on table public.media to anon;

-- 2. Remember confirmed spoiler marks after a review is deleted, so posting the
-- review again cannot remove a moderator's decision.
create table public.review_spoiler_locks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_id uuid not null references public.media(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, media_id)
);

-- Only the trigger functions below use this table.
alter table public.review_spoiler_locks enable row level security;
revoke all privileges on table public.review_spoiler_locks
  from public, anon, authenticated;

create or replace function public.remember_spoiler_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The parents are already gone when an account or a title is being deleted.
  insert into public.review_spoiler_locks (user_id, media_id)
  select p.id, m.id
  from public.profiles p
  cross join public.media m
  where p.id = old.user_id
    and m.id = old.media_id
  on conflict do nothing;

  return old;
end;
$$;

create or replace function public.restore_spoiler_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.review_spoiler_locks l
    where l.user_id = new.user_id
      and l.media_id = new.media_id
  ) then
    new.contains_spoilers := true;
    new.spoiler_locked := true;
  end if;

  return new;
end;
$$;

revoke all on function public.remember_spoiler_lock()
  from public, anon, authenticated;
revoke all on function public.restore_spoiler_lock()
  from public, anon, authenticated;

create trigger remember_spoiler_lock_trigger
  after delete on public.reviews
  for each row
  when (old.spoiler_locked)
  execute function public.remember_spoiler_lock();

create trigger restore_spoiler_lock_trigger
  before insert on public.reviews
  for each row
  execute function public.restore_spoiler_lock();
