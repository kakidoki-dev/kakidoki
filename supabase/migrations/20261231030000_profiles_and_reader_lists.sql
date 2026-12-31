-- 1. Reading details on profiles. Private unless the reader turns them on.
alter table public.profiles
  add column show_reading boolean not null default false,
  add column yearly_goal integer
    check (yearly_goal is null or yearly_goal between 1 and 1000);

-- Neither column is readable directly; each reader gets only their own values.
create or replace function public.my_reading_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'show_reading', p.show_reading,
    'yearly_goal', p.yearly_goal
  )
  from public.profiles p
  where p.id = (select auth.uid());
$$;

revoke all on function public.my_reading_settings() from public, anon;
grant execute on function public.my_reading_settings() to authenticated;

-- Returns null unless the reader shares their reading or is the caller.
-- 18+ stories only ever count on the reader's own view.
create or replace function public.profile_reading(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with owner as (
    select p.id, p.show_reading, p.yearly_goal
    from public.profiles p
    where p.id = p_user_id
      and (p.show_reading or p.id = (select auth.uid()))
  ),
  logs as (
    select
      l.media_id, l.status, l.current_chapter, l.total_chapters,
      l.completed_at, l.updated_at,
      m.title, m.slug, m.cover_url, m.media_type,
      greatest(
        l.current_chapter,
        case when l.status = 'completed' then l.total_chapters end
      ) as chapters
    from public.reading_logs l
    join owner o on o.id = l.user_id
    join public.media m on m.id = l.media_id
    where m.content_rating <> 'adult'
      or (
        o.id = (select auth.uid())
        and (select public.adult_content_enabled())
      )
  ),
  started as (
    select * from logs where status <> 'plan_to_read'
  ),
  tags as (
    select v.tag, count(distinct v.media_id) as stories
    from public.media_tag_votes v
    join started s on s.media_id = v.media_id
    group by v.tag
  )
  select jsonb_build_object(
    'shared', o.show_reading,
    'yearly_goal', o.yearly_goal,
    'chapters', (select coalesce(sum(chapters), 0) from started),
    'completed', (select count(*) from logs where status = 'completed'),
    'completed_this_year', (
      select count(*) from logs
      where status = 'completed'
        and extract(year from completed_at) = extract(year from now())
    ),
    'types', (
      select coalesce(jsonb_object_agg(t.media_type, t.stories), '{}')
      from (
        select media_type, count(*) as stories from started group by media_type
      ) t
    ),
    'mood', (
      select tag from tags where tag like 'mood:%'
      order by stories desc, tag limit 1
    ),
    'pace', (
      select tag from tags where tag like 'pace:%'
      order by stories desc, tag limit 1
    ),
    'current', (
      select coalesce(jsonb_agg(to_jsonb(c)), '[]')
      from (
        select title, slug, cover_url, current_chapter, total_chapters
        from logs where status = 'reading'
        order by updated_at desc limit 6
      ) c
    ),
    'finished', (
      select coalesce(jsonb_agg(to_jsonb(f)), '[]')
      from (
        select title, slug, completed_at
        from logs where status = 'completed' and completed_at is not null
        order by completed_at desc, updated_at desc limit 6
      ) f
    )
  )
  from owner o;
$$;

revoke all on function public.profile_reading(uuid) from public;
grant execute on function public.profile_reading(uuid) to anon, authenticated;

-- 2. Up to five favorite stories, picked by the reader and public.
create table public.profile_favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_id uuid not null references public.media(id) on delete cascade,
  position smallint not null check (position between 1 and 5),
  primary key (user_id, media_id),
  unique (user_id, position)
);

alter table public.profile_favorites enable row level security;
revoke all privileges on table public.profile_favorites
  from public, anon, authenticated;
grant select on table public.profile_favorites to anon, authenticated;
grant insert, delete on table public.profile_favorites to authenticated;

create policy "Favorites are public"
  on public.profile_favorites for select
  to anon, authenticated
  using (exists (select 1 from public.media m where m.id = media_id));

create policy "Readers add their own favorites"
  on public.profile_favorites for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.media m where m.id = media_id)
  );

create policy "Readers remove their own favorites"
  on public.profile_favorites for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Runs as the caller. 18+ picks hidden by the caller's own setting are not in
-- the form, so they keep their place instead of being deleted.
create or replace function public.set_profile_favorites(p_media_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if cardinality(p_media_ids) > 5 then
    raise exception 'Choose up to 5 favorites' using errcode = '22023';
  end if;

  delete from public.profile_favorites
  where user_id = (select auth.uid())
    and exists (select 1 from public.media m where m.id = media_id);

  insert into public.profile_favorites (user_id, media_id, position)
  select (select auth.uid()), wanted.media_id, free.position
  from (
    select w.media_id, row_number() over (order by min(w.place)) as rank
    from unnest(p_media_ids) with ordinality as w(media_id, place)
    join public.media m on m.id = w.media_id
    group by w.media_id
  ) wanted
  join (
    select s.position, row_number() over (order by s.position) as rank
    from generate_series(1, 5) as s(position)
    where s.position not in (
      select u.position from public.my_favorite_positions() as u(position)
    )
  ) free using (rank);
end;
$$;

-- Includes places held by picks the caller currently can't see.
create or replace function public.my_favorite_positions()
returns setof smallint
language sql
stable
security definer
set search_path = ''
as $$
  select f.position
  from public.profile_favorites f
  where f.user_id = (select auth.uid());
$$;

revoke all on function public.my_favorite_positions() from public, anon;
grant execute on function public.my_favorite_positions() to authenticated;
revoke all on function public.set_profile_favorites(uuid[]) from public, anon;
grant execute on function public.set_profile_favorites(uuid[]) to authenticated;

-- 3. Reader-made lists.
create table public.reader_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 100),
  description text check (char_length(description) <= 500),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reader_list_items (
  list_id uuid not null references public.reader_lists(id) on delete cascade,
  media_id uuid not null references public.media(id) on delete cascade,
  position integer not null check (position between 1 and 200),
  primary key (list_id, media_id),
  unique (list_id, position)
);

create table public.reader_list_likes (
  list_id uuid not null references public.reader_lists(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);

create index reader_lists_user_idx on public.reader_lists(user_id);
create index reader_list_items_media_idx on public.reader_list_items(media_id);
create index reader_list_likes_user_idx on public.reader_list_likes(user_id);

alter table public.reader_lists enable row level security;
alter table public.reader_list_items enable row level security;
alter table public.reader_list_likes enable row level security;
revoke all privileges on table
  public.reader_lists, public.reader_list_items, public.reader_list_likes
  from public, anon, authenticated;

grant select on table public.reader_lists, public.reader_list_items to anon;
grant select, delete on table public.reader_lists to authenticated;
grant insert (user_id, title, description, is_public)
  on table public.reader_lists to authenticated;
grant update (title, description, is_public, updated_at)
  on table public.reader_lists to authenticated;
grant select, insert, delete on table public.reader_list_items to authenticated;
grant select, delete on table public.reader_list_likes to authenticated;
grant insert (list_id, user_id) on table public.reader_list_likes to authenticated;

create policy "Public lists are viewable"
  on public.reader_lists for select
  to anon, authenticated
  using (is_public or user_id = (select auth.uid()));

create policy "Readers create their own lists"
  on public.reader_lists for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Readers edit their own lists"
  on public.reader_lists for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Owners and moderators delete lists"
  on public.reader_lists for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.review_moderators rm
      where rm.user_id = (select auth.uid())
    )
  );

create policy "List stories follow the list"
  on public.reader_list_items for select
  to anon, authenticated
  using (
    exists (select 1 from public.reader_lists l where l.id = list_id)
    and exists (select 1 from public.media m where m.id = media_id)
  );

create policy "Owners add list stories"
  on public.reader_list_items for insert
  to authenticated
  with check (
    exists (
      select 1 from public.reader_lists l
      where l.id = list_id and l.user_id = (select auth.uid())
    )
    and exists (select 1 from public.media m where m.id = media_id)
  );

create policy "Owners remove list stories"
  on public.reader_list_items for delete
  to authenticated
  using (
    exists (
      select 1 from public.reader_lists l
      where l.id = list_id and l.user_id = (select auth.uid())
    )
  );

-- Who liked a list stays private; everyone else only sees the total.
create policy "Readers see their own likes"
  on public.reader_list_likes for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Readers like lists they can see"
  on public.reader_list_likes for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.reader_lists l where l.id = list_id)
  );

create policy "Readers remove their own likes"
  on public.reader_list_likes for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Every place taken in the caller's own list, hidden 18+ stories included.
create or replace function public.my_list_positions(p_list_id uuid)
returns setof integer
language sql
stable
security definer
set search_path = ''
as $$
  select i.position
  from public.reader_list_items i
  join public.reader_lists l on l.id = i.list_id
  where i.list_id = p_list_id
    and l.user_id = (select auth.uid());
$$;

revoke all on function public.my_list_positions(uuid) from public, anon;
grant execute on function public.my_list_positions(uuid) to authenticated;

-- Creates a list, or replaces the visible contents of the caller's own list.
create or replace function public.save_reader_list(
  p_list_id uuid,
  p_title text,
  p_description text,
  p_is_public boolean,
  p_media_ids uuid[]
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  saved_id uuid;
begin
  if cardinality(p_media_ids) > 200 then
    raise exception 'A list can hold up to 200 stories' using errcode = '22023';
  end if;

  if p_list_id is null then
    insert into public.reader_lists (user_id, title, description, is_public)
    values ((select auth.uid()), p_title, p_description, p_is_public)
    returning id into saved_id;
  else
    update public.reader_lists
    set title = p_title,
        description = p_description,
        is_public = p_is_public,
        updated_at = now()
    where id = p_list_id
    returning id into saved_id;

    if saved_id is null then
      raise exception 'List not found' using errcode = 'P0002';
    end if;

    delete from public.reader_list_items
    where list_id = saved_id
      and exists (select 1 from public.media m where m.id = media_id);
  end if;

  insert into public.reader_list_items (list_id, media_id, position)
  select saved_id, wanted.media_id, free.position
  from (
    select w.media_id, row_number() over (order by min(w.place)) as rank
    from unnest(p_media_ids) with ordinality as w(media_id, place)
    join public.media m on m.id = w.media_id
    group by w.media_id
  ) wanted
  join (
    select s.position, row_number() over (order by s.position) as rank
    from generate_series(1, 200) as s(position)
    where s.position not in (
      select u.position
      from public.my_list_positions(saved_id) as u(position)
    )
  ) free using (rank);

  return saved_id;
end;
$$;

revoke all on function public.save_reader_list(uuid, text, text, boolean, uuid[])
  from public, anon;
grant execute on function
  public.save_reader_list(uuid, text, text, boolean, uuid[]) to authenticated;

-- Adds one story at the end. Adding it twice changes nothing.
create or replace function public.add_to_reader_list(
  p_list_id uuid,
  p_media_id uuid
)
returns void
language sql
set search_path = ''
as $$
  insert into public.reader_list_items (list_id, media_id, position)
  values (
    p_list_id,
    p_media_id,
    (
      select coalesce(max(u.position), 0) + 1
      from public.my_list_positions(p_list_id) as u(position)
    )
  )
  on conflict (list_id, media_id) do nothing;
$$;

revoke all on function public.add_to_reader_list(uuid, uuid) from public, anon;
grant execute on function public.add_to_reader_list(uuid, uuid)
  to authenticated;

-- List previews. With no filter: public lists that have stories, best first.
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

revoke all on function public.list_cards(uuid, uuid, integer, integer)
  from public;
grant execute on function public.list_cards(uuid, uuid, integer, integer)
  to anon, authenticated;

-- 4. Readers with the most written reviews, recent ones counting first.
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
  group by p.id
  order by 5 desc, 4 desc, p.username
  limit least(greatest(p_limit, 0), 50);
$$;

revoke all on function public.top_reviewers(integer) from public;
grant execute on function public.top_reviewers(integer) to anon, authenticated;
