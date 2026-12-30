
-- Remove public review visibility
drop policy if exists "Reviews are viewable"
on public.reviews;

-- Only authenticated users can view reviews and comments
create policy "Authenticated users can view reviews"
on public.reviews
for select
to authenticated
using (
  exists (
    select 1
    from public.media m
    where m.id = media_id
  )
);

-- Hide aggregate ratings from anonymous visitors
revoke select on public.media from anon;

-- Allow anonymous visitors to browse media without rating information
grant select (
  id,
  title,
  alternative_titles,
  slug,
  description,
  media_type,
  status,
  content_rating,
  cover_url,
  release_year,
  external_source,
  external_id,
  created_at,
  updated_at
)
on public.media to anon;
