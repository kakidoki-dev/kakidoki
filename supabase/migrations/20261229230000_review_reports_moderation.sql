create table if not exists public.review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null
    references public.reviews(id) on delete cascade,
  reporter_id uuid not null
    references public.profiles(id) on delete cascade,
  reason text not null default 'unmarked_spoiler'
    check (reason = 'unmarked_spoiler'),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  constraint one_report_per_user_per_review
    unique (review_id, reporter_id)
);

create table if not exists public.review_moderators (
  user_id uuid primary key
    references public.profiles(id) on delete cascade,
  added_at timestamptz not null default now()
);

create index if not exists review_reports_status_created_idx
  on public.review_reports(status, created_at);

alter table public.review_reports enable row level security;
alter table public.review_moderators enable row level security;

revoke all privileges on table public.review_reports
  from public, anon, authenticated;
grant select, insert on table public.review_reports to authenticated;

revoke all privileges on table public.review_moderators
  from public, anon, authenticated;
grant select on table public.review_moderators to authenticated;

drop policy if exists "Users can view their own review reports"
  on public.review_reports;
drop policy if exists "Reporters and moderators can view reports"
  on public.review_reports;
create policy "Reporters and moderators can view reports"
  on public.review_reports for select
  to authenticated
  using (
    reporter_id = (select auth.uid())
    or exists (
      select 1
      from public.review_moderators m
      where m.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can report another user's review"
  on public.review_reports;
create policy "Users can report another user's review"
  on public.review_reports for insert
  to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and reviewed_at is null
    and reviewed_by is null
    and exists (
      select 1
      from public.reviews r
      where r.id = review_id
        and r.user_id <> (select auth.uid())
    )
  );

drop policy if exists "Users can view their own moderator entry"
  on public.review_moderators;
create policy "Users can view their own moderator entry"
  on public.review_moderators for select
  to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.moderate_spoiler_report(
  p_report_id uuid,
  p_decision text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_review_id uuid;
begin
  if not exists (
    select 1
    from public.review_moderators m
    where m.user_id = (select auth.uid())
  ) then
    raise exception using
      errcode = '42501',
      message = 'Only a review moderator can decide reports';
  end if;

  if p_decision not in ('confirmed', 'rejected') then
    raise exception 'Decision must be confirmed or rejected';
  end if;

  select rr.review_id
  into target_review_id
  from public.review_reports rr
  where rr.id = p_report_id
    and rr.status = 'pending'
  for update;

  if target_review_id is null then
    raise exception 'Pending report not found';
  end if;

  update public.review_reports
  set
    status = p_decision,
    reviewed_at = now(),
    reviewed_by = (select auth.uid())
  where id = p_report_id;

  if p_decision = 'confirmed' then
    update public.reviews
    set contains_spoilers = true
    where id = target_review_id;
  end if;
end;
$$;

revoke all on function public.moderate_spoiler_report(uuid, text)
  from public, anon;
grant execute on function public.moderate_spoiler_report(uuid, text)
  to authenticated;
