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

update public.reviews r
set spoiler_locked = true
where r.contains_spoilers
  and exists (
    select 1
    from public.review_reports rr
    where rr.review_id = r.id
      and rr.status = 'confirmed'
  );
