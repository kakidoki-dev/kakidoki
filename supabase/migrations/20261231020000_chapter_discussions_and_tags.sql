-- 1. Spoiler-safe chapter discussions.
create table public.chapter_comments (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references public.media(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  chapter numeric(10,2) not null check (chapter >= 0),
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index chapter_comments_media_idx
  on public.chapter_comments(media_id, chapter desc, created_at desc);
create index chapter_comments_user_idx on public.chapter_comments(user_id);

-- Runs as the caller, who can only read their own reading log.
create or replace function public.has_read_chapter(
  p_media_id uuid,
  p_chapter numeric
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.reading_logs l
    where l.user_id = (select auth.uid())
      and l.media_id = p_media_id
      and (l.status = 'completed' or l.current_chapter >= p_chapter)
  );
$$;

revoke all on function public.has_read_chapter(uuid, numeric)
  from public, anon;
grant execute on function public.has_read_chapter(uuid, numeric)
  to authenticated;

alter table public.chapter_comments enable row level security;
revoke all privileges on table public.chapter_comments
  from public, anon, authenticated;
grant select, delete on table public.chapter_comments to authenticated;
grant insert (media_id, user_id, chapter, body)
  on table public.chapter_comments to authenticated;

-- Comments past the reader's own progress are never sent to them.
create policy "Readers see comments up to their chapter"
  on public.chapter_comments for select
  to authenticated
  using (
    exists (select 1 from public.media m where m.id = media_id)
    and (
      user_id = (select auth.uid())
      or public.has_read_chapter(media_id, chapter)
    )
  );

create policy "Readers comment on chapters they have read"
  on public.chapter_comments for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.media m where m.id = media_id)
    and public.has_read_chapter(media_id, chapter)
  );

create policy "Authors and moderators can delete comments"
  on public.chapter_comments for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.review_moderators rm
      where rm.user_id = (select auth.uid())
    )
  );

-- Counts only, so locked chapters can be shown without their text.
create or replace function public.chapter_comment_counts(p_media_id uuid)
returns table (chapter numeric, comments bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select c.chapter, count(*)
  from public.chapter_comments c
  join public.media m on m.id = c.media_id
  where c.media_id = p_media_id
    and (m.content_rating <> 'adult' or public.adult_content_enabled())
  group by c.chapter
  order by c.chapter;
$$;

revoke all on function public.chapter_comment_counts(uuid) from public;
grant execute on function public.chapter_comment_counts(uuid)
  to anon, authenticated;

-- 2. Reader tags: mood, pace and content warnings.
create table public.media_tag_votes (
  media_id uuid not null references public.media(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tag text not null check (tag in (
    'mood:cozy', 'mood:funny', 'mood:romantic', 'mood:adventurous',
    'mood:emotional', 'mood:tense', 'mood:dark',
    'pace:slow', 'pace:medium', 'pace:fast',
    'warning:gore', 'warning:violence', 'warning:sexual_content',
    'warning:sexual_violence', 'warning:abuse', 'warning:self_harm',
    'warning:death'
  )),
  created_at timestamptz not null default now(),
  primary key (media_id, user_id, tag)
);

create index media_tag_votes_tag_idx on public.media_tag_votes(tag, media_id);
create index media_tag_votes_user_idx on public.media_tag_votes(user_id);

alter table public.media_tag_votes enable row level security;
revoke all privileges on table public.media_tag_votes
  from public, anon, authenticated;
grant select, insert, delete on table public.media_tag_votes to authenticated;

-- Who voted for what stays private; everyone else only sees totals.
create policy "Readers manage their own tags"
  on public.media_tag_votes for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.media m where m.id = media_id)
  );

create or replace function public.set_media_tags(
  p_media_id uuid,
  p_tags text[]
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.media_tag_votes v
  where v.media_id = p_media_id
    and v.user_id = (select auth.uid())
    and v.tag <> all (p_tags);

  insert into public.media_tag_votes (media_id, user_id, tag)
  select p_media_id, (select auth.uid()), t.tag
  from (select distinct unnest(p_tags) as tag) t
  on conflict do nothing;
end;
$$;

revoke all on function public.set_media_tags(uuid, text[]) from public, anon;
grant execute on function public.set_media_tags(uuid, text[]) to authenticated;

create or replace function public.media_tag_counts(p_media_id uuid)
returns table (tag text, votes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select v.tag, count(*)
  from public.media_tag_votes v
  join public.media m on m.id = v.media_id
  where v.media_id = p_media_id
    and (m.content_rating <> 'adult' or public.adult_content_enabled())
  group by v.tag
  order by count(*) desc, v.tag;
$$;

revoke all on function public.media_tag_counts(uuid) from public;
grant execute on function public.media_tag_counts(uuid) to anon, authenticated;

-- Titles with every wanted tag and none of the unwanted ones. Untagged titles
-- are left out, because nothing is known about their content.
create or replace function public.media_ids_by_tags(
  p_include text[],
  p_exclude text[]
)
returns table (media_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select v.media_id
  from public.media_tag_votes v
  join public.media m on m.id = v.media_id
  where m.content_rating <> 'adult' or public.adult_content_enabled()
  group by v.media_id
  having array_agg(distinct v.tag) @> p_include
    and not array_agg(distinct v.tag) && p_exclude
  order by count(distinct v.user_id) desc
  limit 200;
$$;

revoke all on function public.media_ids_by_tags(text[], text[]) from public;
grant execute on function public.media_ids_by_tags(text[], text[])
  to anon, authenticated;
