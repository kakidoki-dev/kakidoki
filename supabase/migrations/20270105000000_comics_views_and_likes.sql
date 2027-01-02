alter type public.media_type add value if not exists 'comics';

-- Story views and likes, shown on covers and story pages.

-- Only a total per story: who looked at what is never stored.
create table public.media_views (
  media_id uuid primary key references public.media(id) on delete cascade,
  views bigint not null default 0 check (views >= 0)
);

alter table public.media_views enable row level security;
revoke all privileges on table public.media_views
  from public, anon, authenticated;

create table public.media_likes (
  media_id uuid not null references public.media(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (media_id, user_id)
);

create index media_likes_user_idx on public.media_likes(user_id);

alter table public.media_likes enable row level security;
revoke all privileges on table public.media_likes
  from public, anon, authenticated;
grant select, delete on table public.media_likes to authenticated;
grant insert (media_id, user_id) on table public.media_likes to authenticated;

-- Who liked a story stays private; everyone else only sees totals.
create policy "Readers manage their own story likes"
  on public.media_likes for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.media m where m.id = media_id)
  );

-- Only the website's server may count a view, so visitors can't call this.
create or replace function public.add_media_view(p_media_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.media_views as v (media_id, views)
  select m.id, 1 from public.media m where m.id = p_media_id
  on conflict (media_id) do update set views = v.views + 1;
$$;

revoke all on function public.add_media_view(uuid)
  from public, anon, authenticated;
grant execute on function public.add_media_view(uuid) to service_role;

create or replace function public.media_stats(p_media_ids uuid[])
returns table (media_id uuid, views bigint, likes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    coalesce(v.views, 0),
    (select count(*) from public.media_likes l where l.media_id = m.id)
  from public.media m
  left join public.media_views v on v.media_id = m.id
  where m.id = any (p_media_ids[1:200])
    and (m.content_rating <> 'adult' or public.adult_content_enabled());
$$;

revoke all on function public.media_stats(uuid[]) from public;
grant execute on function public.media_stats(uuid[]) to anon, authenticated;
