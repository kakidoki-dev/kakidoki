alter table public.reviews
  add column if not exists spoiler_pending_review
  boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.reviews'::regclass
      and conname = 'pending_spoiler_must_remain_marked'
  ) then
    alter table public.reviews
      add constraint pending_spoiler_must_remain_marked
      check (not spoiler_pending_review or contains_spoilers);
  end if;
end;
$$;

alter table public.review_reports
  drop constraint if exists review_reports_reason_check;

alter table public.review_reports
  add constraint review_reports_reason_check
  check (reason in ('unmarked_spoiler', 'moderator_flag'));

revoke insert on table public.reviews
  from public, anon, authenticated;
grant insert (
  user_id,
  media_id,
  rating,
  review_text,
  contains_spoilers,
  created_at,
  updated_at
)
  on table public.reviews to authenticated;

revoke update on table public.reviews
  from public, anon, authenticated;
grant update (rating, review_text, contains_spoilers, updated_at)
  on table public.reviews to authenticated;

create or replace function public.flag_review_for_moderation(
  p_review_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  review_owner_id uuid;
  is_spoiler boolean;
  report_id uuid;
begin
  if actor_id is null or not exists (
    select 1
    from public.review_moderators m
    where m.user_id = actor_id
  ) then
    raise exception using errcode = '42501',
      message = 'Only a moderator can flag a review';
  end if;

  select r.user_id, r.contains_spoilers
  into review_owner_id, is_spoiler
  from public.reviews r
  where r.id = p_review_id
  for update;

  if not found then
    raise exception 'Review not found';
  end if;

  if review_owner_id = actor_id then
    raise exception 'You cannot flag your own review';
  end if;

  if is_spoiler then
    raise exception 'This review is already marked as a spoiler';
  end if;

  insert into public.review_reports (
    review_id, reporter_id, reason, status, reviewed_at, reviewed_by
  )
  values (
    p_review_id, actor_id, 'moderator_flag', 'pending', null, null
  )
  on conflict (review_id, reporter_id)
  do update set
    reason = 'moderator_flag',
    status = 'pending',
    created_at = now(),
    reviewed_at = null,
    reviewed_by = null
  returning id into report_id;

  update public.reviews
  set
    contains_spoilers = true,
    spoiler_pending_review = true
  where id = p_review_id;

  return report_id;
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
  actor_id uuid := (select auth.uid());
  target_review_id uuid;
  report_creator_id uuid;
  report_reason text;
begin
  if actor_id is null or not exists (
    select 1
    from public.review_moderators m
    where m.user_id = actor_id
  ) then
    raise exception using errcode = '42501',
      message = 'Only a moderator can decide reports';
  end if;

  if p_decision not in ('confirmed', 'rejected') then
    raise exception 'Decision must be confirmed or rejected';
  end if;

  select rr.review_id, rr.reporter_id, rr.reason
  into target_review_id, report_creator_id, report_reason
  from public.review_reports rr
  where rr.id = p_report_id
    and rr.status = 'pending'
  for update;

  if not found then
    raise exception 'Pending report not found';
  end if;

  if report_creator_id = actor_id then
    raise exception 'A moderator cannot decide their own flag';
  end if;

  update public.review_reports
  set
    status = p_decision,
    reviewed_at = now(),
    reviewed_by = actor_id
  where id = p_report_id;

  if p_decision = 'confirmed' then
    update public.reviews
    set
      contains_spoilers = true,
      spoiler_pending_review = false,
      spoiler_locked = true
    where id = target_review_id;

  elsif report_reason = 'moderator_flag'
    and not exists (
      select 1
      from public.review_reports rr
      where rr.review_id = target_review_id
        and rr.status = 'confirmed'
    ) then
    update public.reviews
    set
      contains_spoilers = false,
      spoiler_pending_review = false,
      spoiler_locked = false
    where id = target_review_id;
  end if;
end;
$$;

revoke all on function public.flag_review_for_moderation(uuid)
  from public, anon;
grant execute on function public.flag_review_for_moderation(uuid)
  to authenticated;

revoke all on function public.moderate_spoiler_report(uuid, text)
  from public, anon;
grant execute on function public.moderate_spoiler_report(uuid, text)
  to authenticated;
