-- 1. Blocking. Only the reader who blocks can see their own list.
create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index user_blocks_blocked_idx on public.user_blocks(blocked_id);

alter table public.user_blocks enable row level security;
revoke all privileges on table public.user_blocks
  from public, anon, authenticated;
grant select, delete on table public.user_blocks to authenticated;
grant insert (blocker_id, blocked_id)
  on table public.user_blocks to authenticated;

create policy "Readers see who they blocked"
  on public.user_blocks for select
  to authenticated
  using (blocker_id = (select auth.uid()));

create policy "Readers block as themselves"
  on public.user_blocks for insert
  to authenticated
  with check (blocker_id = (select auth.uid()));

create policy "Readers unblock as themselves"
  on public.user_blocks for delete
  to authenticated
  using (blocker_id = (select auth.uid()));

-- Blocked in either direction.
create or replace function public.is_blocked_pair(p_one uuid, p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = p_one and b.blocked_id = p_other)
      or (b.blocker_id = p_other and b.blocked_id = p_one)
  );
$$;

revoke all on function public.is_blocked_pair(uuid, uuid)
  from public, anon, authenticated;

-- What a profile page needs to know about the caller and one other reader.
create or replace function public.block_state(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.user_blocks b
      where b.blocker_id = (select auth.uid()) and b.blocked_id = p_user_id
    ) then 'blocked_by_me'
    when public.is_blocked_pair((select auth.uid()), p_user_id)
      then 'blocked_me'
    else 'none'
  end;
$$;

revoke all on function public.block_state(uuid) from public, anon;
grant execute on function public.block_state(uuid) to authenticated;

-- Readers whose posts the caller shouldn't get. Moderators still get
-- everything, so nobody can hide from moderation by blocking them.
create or replace function public.hidden_user_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when b.blocker_id = (select auth.uid()) then b.blocked_id
    else b.blocker_id
  end
  from public.user_blocks b
  where (select auth.uid()) in (b.blocker_id, b.blocked_id)
    and not exists (
      select 1 from public.review_moderators rm
      where rm.user_id = (select auth.uid())
    );
$$;

revoke all on function public.hidden_user_ids() from public, anon;
grant execute on function public.hidden_user_ids() to authenticated;

-- Added on top of the existing rules. Reacting, replying and liking all need
-- the post to be visible, so they stop working across a block as well.
create policy "Blocked readers' reviews are hidden"
  on public.reviews as restrictive for select
  to authenticated
  using (user_id not in (select public.hidden_user_ids()));

create policy "Blocked readers' comments are hidden"
  on public.chapter_comments as restrictive for select
  to authenticated
  using (user_id not in (select public.hidden_user_ids()));

create policy "Blocked readers' replies are hidden"
  on public.post_replies as restrictive for select
  to authenticated
  using (user_id not in (select public.hidden_user_ids()));

create policy "Blocked readers' lists are hidden"
  on public.reader_lists as restrictive for select
  to authenticated
  using (user_id not in (select public.hidden_user_ids()));

create policy "No following across a block"
  on public.follows as restrictive for insert
  to authenticated
  with check (public.block_state(followed_id) = 'none');

-- Blocking ends follows both ways and clears notifications between the two.
create or replace function public.apply_user_block()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows f
  where (f.follower_id = new.blocker_id and f.followed_id = new.blocked_id)
    or (f.follower_id = new.blocked_id and f.followed_id = new.blocker_id);

  delete from public.notifications n
  where (n.user_id = new.blocker_id and n.actor_id = new.blocked_id)
    or (n.user_id = new.blocked_id and n.actor_id = new.blocker_id);

  return new;
end;
$$;

revoke all on function public.apply_user_block()
  from public, anon, authenticated;

create trigger apply_user_block_trigger
  after insert on public.user_blocks
  for each row execute function public.apply_user_block();

-- Covers what is left: a moderator reacting to someone who blocked them.
create or replace function public.skip_blocked_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_blocked_pair(new.user_id, new.actor_id) then
    return null;
  end if;
  return new;
end;
$$;

revoke all on function public.skip_blocked_notification()
  from public, anon, authenticated;

create trigger skip_blocked_notification_trigger
  before insert on public.notifications
  for each row execute function public.skip_blocked_notification();

-- These run with the owner's rights, so they need the same filter by hand.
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
    and c.user_id not in (select public.hidden_user_ids())
  group by c.chapter
  order by c.chapter;
$$;

create or replace function public.list_cards(
  p_user_id uuid default null,
  p_list_id uuid default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  user_id uuid,
  title text,
  description text,
  is_public boolean,
  username text,
  display_name text,
  avatar_url text,
  stories bigint,
  likes bigint,
  liked boolean,
  covers text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    l.id, l.user_id, l.title, l.description, l.is_public,
    p.username, p.display_name, p.avatar_url,
    items.stories, liked.likes, liked.mine, items.covers
  from public.reader_lists l
  join public.profiles p on p.id = l.user_id
  cross join lateral (
    select
      count(*) as stories,
      coalesce(
        (array_agg(m.cover_url order by i.position)
          filter (where m.cover_url is not null))[1:5],
        '{}'
      ) as covers
    from public.reader_list_items i
    join public.media m on m.id = i.media_id
    where i.list_id = l.id
      and (
        m.content_rating <> 'adult'
        or (select public.adult_content_enabled())
      )
  ) items
  cross join lateral (
    select
      count(*) as likes,
      coalesce(bool_or(k.user_id = (select auth.uid())), false) as mine
    from public.reader_list_likes k
    where k.list_id = l.id
  ) liked
  where (l.is_public or l.user_id = (select auth.uid()))
    and l.user_id not in (select public.hidden_user_ids())
    and (p_user_id is null or l.user_id = p_user_id)
    and (p_list_id is null or l.id = p_list_id)
    and (
      p_user_id is not null
      or p_list_id is not null
      or (l.is_public and items.stories > 0)
    )
  order by liked.likes desc, l.created_at desc, l.id
  limit least(greatest(p_limit, 0), 100)
  offset greatest(p_offset, 0);
$$;

create or replace function public.top_reviewers(p_limit integer default 5)
returns table (
  username text,
  display_name text,
  avatar_url text,
  reviews bigint,
  recent_reviews bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.username, p.display_name, p.avatar_url,
    count(*),
    count(*) filter (where r.created_at >= now() - interval '30 days')
  from public.reviews r
  join public.profiles p on p.id = r.user_id
  join public.media m on m.id = r.media_id
  where trim(coalesce(r.review_text, '')) <> ''
    and m.content_rating <> 'adult'
    and r.user_id not in (select public.hidden_user_ids())
  group by p.id
  order by 5 desc, 4 desc, p.username
  limit least(greatest(p_limit, 0), 50);
$$;

-- 2. Follow back.
create or replace function public.follow_summary(p_user_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'followers', (
      select count(*) from public.follows where followed_id = p_user_id
    ),
    'following', (
      select count(*) from public.follows where follower_id = p_user_id
    ),
    'followed_by_me', exists (
      select 1 from public.follows
      where followed_id = p_user_id and follower_id = (select auth.uid())
    ),
    'follows_me', exists (
      select 1 from public.follows
      where follower_id = p_user_id and followed_id = (select auth.uid())
    )
  );
$$;

-- New followers get a row each, so each one can have a Follow back button.
-- Everything else is still one row per post and kind.
drop function public.my_notifications(integer);
create function public.my_notifications(p_limit integer default 50)
returns table (
  kind text,
  review_id uuid,
  comment_id uuid,
  list_id uuid,
  actor_id uuid,
  username text,
  display_name text,
  avatar_url text,
  others bigint,
  title text,
  slug text,
  created_at timestamptz,
  unread boolean,
  muted boolean,
  following boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with grouped as (
    select
      n.kind, n.review_id, n.comment_id, n.list_id,
      (array_agg(n.actor_id order by n.created_at desc))[1] as actor_id,
      count(distinct n.actor_id) - 1 as others,
      max(n.created_at) as created_at,
      bool_or(n.read_at is null) as unread
    from public.notifications n
    where n.user_id = (select auth.uid())
    group by
      n.kind, n.review_id, n.comment_id, n.list_id,
      case when n.kind = 'follow' then n.actor_id end
  )
  select
    g.kind, g.review_id, g.comment_id, g.list_id, g.actor_id,
    p.username, p.display_name, p.avatar_url, g.others,
    coalesce(l.title, m.title), m.slug, g.created_at, g.unread,
    exists (
      select 1 from public.notification_mutes q
      where q.user_id = (select auth.uid())
        and (q.review_id = g.review_id or q.comment_id = g.comment_id)
    ),
    exists (
      select 1 from public.follows f
      where f.follower_id = (select auth.uid()) and f.followed_id = g.actor_id
    )
  from grouped g
  join public.profiles p on p.id = g.actor_id
  left join public.reader_lists l on l.id = g.list_id
  left join public.reviews r on r.id = g.review_id
  left join public.chapter_comments c on c.id = g.comment_id
  left join public.media m on m.id = coalesce(r.media_id, c.media_id)
  where m.id is null
    or m.content_rating <> 'adult'
    or (select public.adult_content_enabled())
  order by g.created_at desc
  limit least(greatest(p_limit, 0), 100);
$$;

revoke all on function public.my_notifications(integer) from public, anon;
grant execute on function public.my_notifications(integer) to authenticated;

-- 3. Reports of chapter comments, replies and lists. Reviews keep their own
-- spoiler reports.
create table public.post_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  comment_id uuid references public.chapter_comments(id) on delete cascade,
  reply_id uuid references public.post_replies(id) on delete cascade,
  list_id uuid references public.reader_lists(id) on delete cascade,
  reason text not null check (reason in (
    'harassment', 'hate', 'spoiler', 'sexual', 'spam', 'other'
  )),
  created_at timestamptz not null default now(),
  -- Set when a moderator decides to keep the post. Removing it deletes these.
  dismissed_at timestamptz,
  dismissed_by uuid references public.profiles(id) on delete set null,
  check (num_nonnulls(comment_id, reply_id, list_id) = 1),
  unique nulls not distinct (reporter_id, comment_id, reply_id, list_id)
);

create index post_reports_comment_idx on public.post_reports(comment_id);
create index post_reports_reply_idx on public.post_reports(reply_id);
create index post_reports_list_idx on public.post_reports(list_id);
create index post_reports_dismissed_by_idx
  on public.post_reports(dismissed_by);

alter table public.post_reports enable row level security;
revoke all privileges on table public.post_reports
  from public, anon, authenticated;
grant select (reporter_id, comment_id, reply_id, list_id)
  on table public.post_reports to authenticated;
grant insert (reporter_id, comment_id, reply_id, list_id, reason)
  on table public.post_reports to authenticated;

create policy "Readers see their own post reports"
  on public.post_reports for select
  to authenticated
  using (reporter_id = (select auth.uid()));

create policy "Readers report other readers' posts"
  on public.post_reports for insert
  to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (
      exists (
        select 1 from public.chapter_comments c
        where c.id = comment_id and c.user_id <> (select auth.uid())
      )
      or exists (
        select 1 from public.post_replies r
        where r.id = reply_id and r.user_id <> (select auth.uid())
      )
      or exists (
        select 1 from public.reader_lists l
        where l.id = list_id and l.user_id <> (select auth.uid())
      )
    )
  );

-- One row per reported post. Empty for anyone who isn't a moderator.
create or replace function public.open_post_reports()
returns table (
  kind text,
  post_id uuid,
  reports bigint,
  reasons text[],
  first_reported_at timestamptz,
  author_id uuid,
  username text,
  display_name text,
  body text,
  title text,
  slug text,
  anchor text
)
language sql
stable
security definer
set search_path = ''
as $$
  with grouped as (
    select
      x.comment_id, x.reply_id, x.list_id,
      count(*) as reports,
      array_agg(distinct x.reason) as reasons,
      min(x.created_at) as first_reported_at
    from public.post_reports x
    where x.dismissed_at is null
      and exists (
        select 1 from public.review_moderators rm
        where rm.user_id = (select auth.uid())
      )
    group by x.comment_id, x.reply_id, x.list_id
  )
  select
    case
      when g.comment_id is not null then 'comment'
      when g.reply_id is not null then 'reply'
      else 'list'
    end,
    coalesce(g.comment_id, g.reply_id, g.list_id),
    g.reports, g.reasons, g.first_reported_at,
    p.id, p.username, p.display_name,
    case
      when l.id is not null then concat_ws(E'\n', l.title, l.description)
      else coalesce(c.body, r.body)
    end,
    m.title, m.slug,
    case
      when c.id is not null then 'comment-' || c.id
      when r.comment_id is not null then 'comment-' || r.comment_id
      when r.review_id is not null then 'review-' || r.review_id
    end
  from grouped g
  left join public.chapter_comments c on c.id = g.comment_id
  left join public.post_replies r on r.id = g.reply_id
  left join public.reader_lists l on l.id = g.list_id
  left join public.chapter_comments rc on rc.id = r.comment_id
  left join public.reviews rr on rr.id = r.review_id
  left join public.media m
    on m.id = coalesce(c.media_id, rc.media_id, rr.media_id)
  join public.profiles p on p.id = coalesce(c.user_id, r.user_id, l.user_id)
  order by g.reports desc, g.first_reported_at
  limit 200;
$$;

revoke all on function public.open_post_reports() from public, anon;
grant execute on function public.open_post_reports() to authenticated;

create or replace function public.resolve_post_report(
  p_kind text,
  p_post_id uuid,
  p_remove boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  if not exists (
    select 1 from public.review_moderators rm
    where rm.user_id = (select auth.uid())
  ) then
    raise exception 'Only a moderator can decide reports'
      using errcode = '42501';
  end if;

  v_author := case p_kind
    when 'comment' then
      (select c.user_id from public.chapter_comments c where c.id = p_post_id)
    when 'reply' then
      (select r.user_id from public.post_replies r where r.id = p_post_id)
    when 'list' then
      (select l.user_id from public.reader_lists l where l.id = p_post_id)
  end;

  -- Already removed, by its author or by another moderator.
  if v_author is null then
    return;
  end if;

  if p_remove then
    delete from public.chapter_comments
      where p_kind = 'comment' and id = p_post_id;
    delete from public.post_replies where p_kind = 'reply' and id = p_post_id;
    delete from public.reader_lists where p_kind = 'list' and id = p_post_id;
    return;
  end if;

  if v_author = (select auth.uid()) then
    raise exception 'Another moderator must decide reports of your own post'
      using errcode = '42501';
  end if;

  update public.post_reports x
  set dismissed_at = now(), dismissed_by = (select auth.uid())
  where x.dismissed_at is null
    and case p_kind
      when 'comment' then x.comment_id
      when 'reply' then x.reply_id
      when 'list' then x.list_id
    end = p_post_id;
end;
$$;

revoke all on function public.resolve_post_report(text, uuid, boolean)
  from public, anon;
grant execute on function public.resolve_post_report(text, uuid, boolean)
  to authenticated;
