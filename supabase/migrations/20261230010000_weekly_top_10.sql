create or replace function public.get_weekly_top_10()
returns table (
  id uuid,
  title text,
  slug text,
  media_type public.media_type,
  cover_url text,
  release_year integer,
  weekly_rating numeric,
  weekly_rating_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    m.title,
    m.slug,
    m.media_type,
    m.cover_url,
    m.release_year,
    avg(r.rating)::numeric(3,2) as weekly_rating,
    count(*)::bigint as weekly_rating_count
  from public.reviews r
  join public.media m on m.id = r.media_id
  where r.updated_at >= pg_catalog.now() - interval '7 days'
    and (
      m.content_rating <> 'adult'::public.content_rating
      or exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.is_adult_content_enabled = true
      )
    )
  group by
    m.id,
    m.title,
    m.slug,
    m.media_type,
    m.cover_url,
    m.release_year
  order by
    avg(r.rating) desc,
    count(*) desc,
    m.title asc
  limit 10;
$$;

revoke all on function public.get_weekly_top_10() from public, anon;
grant execute on function public.get_weekly_top_10() to anon, authenticated;
