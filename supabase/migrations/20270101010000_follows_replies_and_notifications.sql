-- 1. Following other readers. Who follows whom is public.
create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create index follows_followed_idx
  on public.follows(followed_id, created_at desc);

alter table public.follows enable row level security;
revoke all privileges on table public.follows from public, anon, authenticated;
grant select on table public.follows to anon, authenticated;
grant insert (follower_id, followed_id) on table public.follows to authenticated;
grant delete on table public.follows to authenticated;

create policy "Follows are public"
  on public.follows for select
  to anon, authenticated
  using (true);

create policy "Readers follow as themselves"
  on public.follows for insert
  to authenticated
  with check (follower_id = (select auth.uid()));

create policy "Readers unfollow as themselves"
  on public.follows for delete
  to authenticated
  using (follower_id = (select auth.uid()));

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
    )
  );
$$;

revoke all on function public.follow_summary(uuid) from public;
grant execute on function public.follow_summary(uuid) to anon, authenticated;

-- 2. Replies to a review or to a chapter comment.
create table public.post_replies (
  id uuid primary key default gen_random_uuid(),
  review_id uuid references public.reviews(id) on delete cascade,
  comment_id uuid references public.chapter_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  check (num_nonnulls(review_id, comment_id) = 1)
);

create index post_replies_review_idx on public.post_replies(review_id);
create index post_replies_comment_idx on public.post_replies(comment_id);
create index post_replies_user_idx on public.post_replies(user_id);

alter table public.post_replies enable row level security;
revoke all privileges on table public.post_replies
  from public, anon, authenticated;
grant select, delete on table public.post_replies to authenticated;
grant insert (review_id, comment_id, user_id, body)
  on table public.post_replies to authenticated;

-- A reply can be seen by whoever can see the post, so the chapter lock holds.
create policy "Replies follow the post"
  on public.post_replies for select
  to authenticated
  using (
    exists (select 1 from public.reviews r where r.id = review_id)
    or exists (select 1 from public.chapter_comments c where c.id = comment_id)
  );

create policy "Readers reply as themselves"
  on public.post_replies for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      exists (select 1 from public.reviews r where r.id = review_id)
      or exists (
        select 1 from public.chapter_comments c where c.id = comment_id
      )
    )
  );

create policy "Authors and moderators delete replies"
  on public.post_replies for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.review_moderators rm
      where rm.user_id = (select auth.uid())
    )
  );

create trigger reject_blocked_language_trigger
  before insert or update on public.post_replies
  for each row execute function public.reject_blocked_language('body');

-- 3. Posts whose author no longer wants to hear about them.
create table public.notification_mutes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  review_id uuid references public.reviews(id) on delete cascade,
  comment_id uuid references public.chapter_comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(review_id, comment_id) = 1),
  unique nulls not distinct (user_id, review_id, comment_id)
);

create index notification_mutes_review_idx
  on public.notification_mutes(review_id);
create index notification_mutes_comment_idx
  on public.notification_mutes(comment_id);

alter table public.notification_mutes enable row level security;
revoke all privileges on table public.notification_mutes
  from public, anon, authenticated;
grant select, delete on table public.notification_mutes to authenticated;
grant insert (user_id, review_id, comment_id)
  on table public.notification_mutes to authenticated;

create policy "Readers see their own mutes"
  on public.notification_mutes for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Readers mute their own posts"
  on public.notification_mutes for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      exists (
        select 1 from public.reviews r
        where r.id = review_id and r.user_id = (select auth.uid())
      )
      or exists (
        select 1 from public.chapter_comments c
        where c.id = comment_id and c.user_id = (select auth.uid())
      )
    )
  );

create policy "Readers unmute their own posts"
  on public.notification_mutes for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- 4. Notifications. Only the triggers below write them, and readers only get
-- their own through the functions, so the table itself is closed.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('reaction', 'reply', 'list_like', 'follow')),
  review_id uuid references public.reviews(id) on delete cascade,
  comment_id uuid references public.chapter_comments(id) on delete cascade,
  list_id uuid references public.reader_lists(id) on delete cascade,
  reply_id uuid references public.post_replies(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  -- Clicking a reaction on and off never piles up.
  unique nulls not distinct
    (user_id, actor_id, kind, review_id, comment_id, list_id, reply_id)
);

create index notifications_actor_idx on public.notifications(actor_id);
create index notifications_review_idx on public.notifications(review_id);
create index notifications_comment_idx on public.notifications(comment_id);
create index notifications_list_idx on public.notifications(list_id);
create index notifications_reply_idx on public.notifications(reply_id);

alter table public.notifications enable row level security;
revoke all privileges on table public.notifications
  from public, anon, authenticated;

create or replace function public.sync_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  source jsonb;
  v_kind text := tg_argv[0];
  v_actor uuid;
  v_recipient uuid;
  v_review uuid;
  v_comment uuid;
  v_list uuid;
  v_reply uuid;
begin
  if tg_op = 'DELETE' then
    source := to_jsonb(old);
  else
    source := to_jsonb(new);
  end if;

  v_actor := coalesce(source ->> 'user_id', source ->> 'follower_id');
  v_review := source ->> 'review_id';
  v_comment := source ->> 'comment_id';
  v_list := source ->> 'list_id';
  if v_kind = 'reply' then
    v_reply := source ->> 'id';
  end if;

  if tg_op = 'DELETE' then
    delete from public.notifications n
    where n.actor_id = v_actor
      and n.kind = v_kind
      and n.review_id is not distinct from v_review
      and n.comment_id is not distinct from v_comment
      and n.list_id is not distinct from v_list
      and n.reply_id is not distinct from v_reply
      and (
        v_kind <> 'follow'
        or n.user_id = (source ->> 'followed_id')::uuid
      );
    return old;
  end if;

  v_recipient := case
    when v_kind = 'follow' then (source ->> 'followed_id')::uuid
    when v_list is not null then
      (select l.user_id from public.reader_lists l where l.id = v_list)
    when v_review is not null then
      (select r.user_id from public.reviews r where r.id = v_review)
    else
      (select c.user_id from public.chapter_comments c where c.id = v_comment)
  end;

  if v_recipient is null or v_recipient = v_actor or exists (
    select 1 from public.notification_mutes q
    where q.user_id = v_recipient
      and (q.review_id = v_review or q.comment_id = v_comment)
  ) then
    return new;
  end if;

  insert into public.notifications
    (user_id, actor_id, kind, review_id, comment_id, list_id, reply_id)
  values
    (v_recipient, v_actor, v_kind, v_review, v_comment, v_list, v_reply)
  on conflict do nothing;

  return new;
end;
$$;

revoke all on function public.sync_notification()
  from public, anon, authenticated;

create trigger sync_notification_trigger
  after insert or delete on public.review_reactions
  for each row execute function public.sync_notification('reaction');
create trigger sync_notification_trigger
  after insert or delete on public.chapter_comment_reactions
  for each row execute function public.sync_notification('reaction');
create trigger sync_notification_trigger
  after insert or delete on public.post_replies
  for each row execute function public.sync_notification('reply');
create trigger sync_notification_trigger
  after insert or delete on public.reader_list_likes
  for each row execute function public.sync_notification('list_like');
create trigger sync_notification_trigger
  after insert or delete on public.follows
  for each row execute function public.sync_notification('follow');

-- One row per post and kind: "Aya and 12 others reacted to your review".
create or replace function public.my_notifications(p_limit integer default 50)
returns table (
  kind text,
  review_id uuid,
  comment_id uuid,
  list_id uuid,
  username text,
  display_name text,
  avatar_url text,
  others bigint,
  title text,
  slug text,
  created_at timestamptz,
  unread boolean,
  muted boolean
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
    group by n.kind, n.review_id, n.comment_id, n.list_id
  )
  select
    g.kind, g.review_id, g.comment_id, g.list_id,
    p.username, p.display_name, p.avatar_url, g.others,
    coalesce(l.title, m.title), m.slug, g.created_at, g.unread,
    exists (
      select 1 from public.notification_mutes q
      where q.user_id = (select auth.uid())
        and (q.review_id = g.review_id or q.comment_id = g.comment_id)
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

create or replace function public.unread_notification_count()
returns bigint
language sql
stable
set search_path = ''
as $$
  select count(*) from public.my_notifications(100) n where n.unread;
$$;

-- Leaves anything that arrived after the page was loaded unread.
create or replace function public.mark_notifications_read(p_before timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications n
  set read_at = now()
  where n.user_id = (select auth.uid())
    and n.read_at is null
    and n.created_at <= p_before;
$$;

revoke all on function public.my_notifications(integer) from public, anon;
revoke all on function public.unread_notification_count() from public, anon;
revoke all on function public.mark_notifications_read(timestamptz)
  from public, anon;
grant execute on function public.my_notifications(integer) to authenticated;
grant execute on function public.unread_notification_count() to authenticated;
grant execute on function public.mark_notifications_read(timestamptz)
  to authenticated;
