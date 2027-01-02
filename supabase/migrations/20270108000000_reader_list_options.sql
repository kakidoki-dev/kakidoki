alter table public.reader_lists
  add column visibility text not null default 'public',
  add column is_ranked boolean not null default false,
  add column display_mode text not null default 'grid',
  add column sort_order text not null default 'manual',
  add column share_token uuid not null default gen_random_uuid() unique;

update public.reader_lists
set visibility = case when is_public then 'public' else 'private' end;

alter table public.reader_lists
  add constraint reader_lists_visibility_check
    check (visibility in ('public', 'unlisted', 'following', 'private')),
  add constraint reader_lists_display_mode_check
    check (display_mode in ('grid', 'rows')),
  add constraint reader_lists_sort_order_check
    check (sort_order in (
      'manual',
      'title_asc',
      'diary_newest',
      'diary_oldest',
      'release_newest',
      'release_oldest',
      'rating_high',
      'rating_low',
      'average_high',
      'average_low',
      'length_shortest',
      'length_longest'
    ));

create function public.sync_reader_list_public_flag()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.is_public := new.visibility = 'public';
  return new;
end;
$$;
revoke all on function public.sync_reader_list_public_flag()
  from public, anon, authenticated;

create trigger reader_lists_sync_public_flag
before insert or update of visibility, is_public
on public.reader_lists
for each row execute function public.sync_reader_list_public_flag();

drop policy if exists "Public lists are viewable" on public.reader_lists;
create policy "Public lists are viewable"
  on public.reader_lists for select
  to anon, authenticated
  using (visibility = 'public' or user_id = (select auth.uid()));

revoke select on table public.reader_lists from anon, authenticated;
grant select (
  id,
  user_id,
  title,
  description,
  is_public,
  visibility,
  is_ranked,
  display_mode,
  sort_order,
  created_at,
  updated_at
) on table public.reader_lists to anon, authenticated;
grant insert (
  user_id,
  title,
  description,
  is_public,
  visibility,
  is_ranked,
  display_mode,
  sort_order
) on table public.reader_lists to authenticated;
grant update (
  title,
  description,
  is_public,
  visibility,
  is_ranked,
  display_mode,
  sort_order,
  updated_at
) on table public.reader_lists to authenticated;

drop function if exists public.save_reader_list(
  uuid, text, text, boolean, uuid[]
);

create function public.save_reader_list(
  p_list_id uuid,
  p_title text,
  p_description text,
  p_visibility text,
  p_is_ranked boolean,
  p_display_mode text,
  p_sort_order text,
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
    insert into public.reader_lists (
      user_id,
      title,
      description,
      is_public,
      visibility,
      is_ranked,
      display_mode,
      sort_order
    )
    values (
      (select auth.uid()),
      p_title,
      p_description,
      p_visibility = 'public',
      p_visibility,
      p_is_ranked,
      p_display_mode,
      p_sort_order
    )
    returning id into saved_id;
  else
    update public.reader_lists
    set title = p_title,
        description = p_description,
        is_public = p_visibility = 'public',
        visibility = p_visibility,
        is_ranked = p_is_ranked,
        display_mode = p_display_mode,
        sort_order = p_sort_order,
        updated_at = now()
    where id = p_list_id
      and user_id = (select auth.uid())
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

revoke all on function public.save_reader_list(
  uuid, text, text, text, boolean, text, text, uuid[]
) from public, anon;
grant execute on function public.save_reader_list(
  uuid, text, text, text, boolean, text, text, uuid[]
) to authenticated;

drop function if exists public.list_cards(uuid, uuid, integer, integer);

create function public.list_cards(
  p_user_id uuid default null,
  p_list_id uuid default null,
  p_limit integer default 20,
  p_offset integer default 0,
  p_share_token uuid default null
)
returns table (
  id uuid,
  user_id uuid,
  title text,
  description text,
  is_public boolean,
  visibility text,
  is_ranked boolean,
  display_mode text,
  sort_order text,
  share_token uuid,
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
    l.id,
    l.user_id,
    l.title,
    l.description,
    l.is_public,
    l.visibility,
    l.is_ranked,
    l.display_mode,
    l.sort_order,
    case
      when l.user_id = (select auth.uid()) then l.share_token
      else null::uuid
    end,
    p.username,
    p.display_name,
    p.avatar_url,
    items.stories,
    liked.likes,
    liked.mine,
    items.covers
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
  where (
      l.user_id = (select auth.uid())
      or l.visibility = 'public'
      or (
        l.visibility = 'unlisted'
        and l.share_token = p_share_token
      )
      or (
        l.visibility = 'following'
        and l.share_token = p_share_token
        and exists (
          select 1
          from public.follows f
          where f.follower_id = (select auth.uid())
            and f.followed_id = l.user_id
        )
      )
    )
    and l.user_id not in (select public.hidden_user_ids())
    and (p_user_id is null or l.user_id = p_user_id)
    and (p_list_id is null or l.id = p_list_id)
    and (
      p_user_id is not null
      or p_list_id is not null
      or (l.visibility = 'public' and items.stories > 0)
    )
  order by liked.likes desc, l.created_at desc, l.id
  limit least(greatest(p_limit, 0), 100)
  offset greatest(p_offset, 0);
$$;

revoke all on function public.list_cards(
  uuid, uuid, integer, integer, uuid
) from public;
grant execute on function public.list_cards(
  uuid, uuid, integer, integer, uuid
) to anon, authenticated;

create function public.reader_list_stories(
  p_list_id uuid,
  p_share_token uuid default null
)
returns table (
  "position" integer,
  id uuid,
  title text,
  slug text,
  cover_url text,
  release_year integer,
  average_rating numeric,
  owner_rating numeric,
  diary_date date,
  story_length numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.position,
    m.id,
    m.title,
    m.slug,
    m.cover_url,
    m.release_year,
    m.average_rating,
    r.rating,
    log.completed_at,
    log.total_chapters
  from public.reader_lists l
  join public.reader_list_items i on i.list_id = l.id
  join public.media m on m.id = i.media_id
  left join public.reviews r
    on r.user_id = l.user_id
    and r.media_id = m.id
  left join public.reading_logs log
    on log.user_id = l.user_id
    and log.media_id = m.id
  where l.id = p_list_id
    and (
      l.user_id = (select auth.uid())
      or l.visibility = 'public'
      or (
        l.visibility = 'unlisted'
        and l.share_token = p_share_token
      )
      or (
        l.visibility = 'following'
        and l.share_token = p_share_token
        and exists (
          select 1
          from public.follows f
          where f.follower_id = (select auth.uid())
            and f.followed_id = l.user_id
        )
      )
    )
    and l.user_id not in (select public.hidden_user_ids())
    and (
      m.content_rating <> 'adult'
      or (select public.adult_content_enabled())
    )
  order by i.position;
$$;

revoke all on function public.reader_list_stories(uuid, uuid)
  from public;
grant execute on function public.reader_list_stories(uuid, uuid)
  to anon, authenticated;

notify pgrst, 'reload schema';
