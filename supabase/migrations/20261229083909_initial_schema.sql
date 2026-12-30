
-- ==========================================
-- KAKIDOKI: INITIAL DATABASE SCHEMA
-- ==========================================

create extension if not exists pgcrypto;

-- 1. ENUM TYPES
create type public.media_type as enum (
  'manga',
  'manhwa',
  'manhua',
  'light_novel',
  'novel',
  'book'
);

create type public.media_status as enum (
  'publishing',
  'completed',
  'hiatus',
  'cancelled'
);

create type public.content_rating as enum (
  'general',
  'teen',
  'mature',
  'adult'
);

-- 2. USER PROFILES
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  bio text,
  avatar_url text,
  is_adult_content_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (
    username ~ '^[a-zA-Z0-9_]{3,24}$'
  )
);

-- 3. MEDIA CATALOG
create table public.media (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  alternative_titles text[] not null default '{}',
  slug text unique not null,
  description text,
  media_type public.media_type not null,
  status public.media_status,
  content_rating public.content_rating not null default 'general',
  cover_url text,
  release_year integer,
  external_source text,
  external_id text,
  average_rating numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_average_rating check (
    average_rating >= 0 and average_rating <= 5
  ),
  constraint media_rating_count check (rating_count >= 0),
  constraint media_release_year check (
    release_year is null or release_year between 1 and 3000
  ),
  constraint media_external_source_id unique (
    external_source,
    external_id
  )
);

create index media_title_idx
  on public.media using gin (to_tsvector('simple', title));

create index media_type_idx
  on public.media(media_type);

create index media_rating_idx
  on public.media(average_rating desc);

-- 4. REVIEWS AND RATINGS
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_id uuid not null references public.media(id) on delete cascade,
  rating numeric(2,1) not null,
  review_text text,
  contains_spoilers boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint review_rating_range check (
    rating >= 0.5 and rating <= 5
    and rating * 2 = floor(rating * 2)
  ),
  constraint one_review_per_user_per_media unique (
    user_id,
    media_id
  )
);

create index reviews_media_idx on public.reviews(media_id);
create index reviews_user_idx on public.reviews(user_id);

-- 5. READING LOGS
create table public.reading_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_id uuid not null references public.media(id) on delete cascade,
  status text not null default 'reading'
    check (status in (
      'reading',
      'completed',
      'on_hold',
      'dropped',
      'plan_to_read'
    )),
  current_chapter numeric(10,2) not null default 0,
  total_chapters numeric(10,2),
  started_at date,
  completed_at date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reading_progress_nonnegative check (
    current_chapter >= 0
    and (total_chapters is null or total_chapters >= 0)
  ),
  constraint one_reading_log_per_user_media unique (
    user_id,
    media_id
  )
);

create index reading_logs_user_idx on public.reading_logs(user_id);
create index reading_logs_media_idx on public.reading_logs(media_id);

-- 6. AUTOMATIC PROFILE CREATION
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_username text;
begin
  generated_username := 'user_' || replace(new.id::text, '-', '');

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    generated_username,
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 7. AUTOMATIC RATING AGGREGATES
create or replace function public.update_media_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected_media_id uuid;
begin
  if tg_op = 'DELETE' then
    affected_media_id := old.media_id;
  else
    affected_media_id := new.media_id;
  end if;

  if tg_op = 'UPDATE' and old.media_id <> new.media_id then
    update public.media
    set
      average_rating = coalesce((
        select round(avg(r.rating), 2)
        from public.reviews r
        where r.media_id = old.media_id
      ), 0),
      rating_count = (
        select count(*)
        from public.reviews r
        where r.media_id = old.media_id
      )
    where id = old.media_id;
  end if;

  update public.media
  set
    average_rating = coalesce((
      select round(avg(r.rating), 2)
      from public.reviews r
      where r.media_id = affected_media_id
    ), 0),
    rating_count = (
      select count(*)
      from public.reviews r
      where r.media_id = affected_media_id
    )
  where id = affected_media_id;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create trigger update_media_rating_trigger
  after insert or update or delete on public.reviews
  for each row execute function public.update_media_rating();

-- 8. ROW LEVEL SECURITY
alter table public.profiles enable row level security;
alter table public.media enable row level security;
alter table public.reviews enable row level security;
alter table public.reading_logs enable row level security;

-- Profiles: public profile viewing
create policy "Profiles are publicly viewable"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Media: publicly viewable
create policy "Media is publicly viewable"
  on public.media for select
  to anon, authenticated
  using (
    content_rating <> 'adult'
    or (
      (select auth.uid()) is not null
      and exists (
        select 1
        from public.profiles p
        where p.id = (select auth.uid())
          and p.is_adult_content_enabled = true
      )
    )
  );

-- Reviews: publicly viewable, subject to media visibility
create policy "Reviews are viewable"
  on public.reviews for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.media m
      where m.id = media_id
    )
  );

create policy "Users can create their own reviews"
  on public.reviews for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own reviews"
  on public.reviews for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own reviews"
  on public.reviews for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Reading logs: private to their owner
create policy "Users can view their own reading logs"
  on public.reading_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own reading logs"
  on public.reading_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own reading logs"
  on public.reading_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own reading logs"
  on public.reading_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);
