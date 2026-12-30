alter table public.reviews
  add column if not exists spoiler_locked boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.reviews'::regclass
      and conname = 'confirmed_spoiler_cannot_be_unmarked'
  ) then
    alter table public.reviews
      add constraint confirmed_spoiler_cannot_be_unmarked
      check (not spoiler_locked or contains_spoilers);
  end if;
end;
$$;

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
    set
      contains_spoilers = true,
      spoiler_locked = true
    where id = target_review_id;
  end if;
end;
$$;
