
-- ============================================
-- KAKIDOKI: TIGHTEN MEDIA AND REVIEW PERMISSIONS
-- ============================================

-- 1. Remove excessive table-level permissions
REVOKE ALL PRIVILEGES ON TABLE public.media
FROM anon, authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.reviews
FROM anon, authenticated;


-- 2. Remove anonymous and authenticated
-- column-level write permissions on media
REVOKE
  INSERT (
    id, title, alternative_titles, slug, description,
    media_type, status, content_rating, cover_url,
    release_year, external_source, external_id,
    average_rating, rating_count, created_at, updated_at
  ),
  UPDATE (
    id, title, alternative_titles, slug, description,
    media_type, status, content_rating, cover_url,
    release_year, external_source, external_id,
    average_rating, rating_count, created_at, updated_at
  ),
  REFERENCES (
    id, title, alternative_titles, slug, description,
    media_type, status, content_rating, cover_url,
    release_year, external_source, external_id,
    average_rating, rating_count, created_at, updated_at
  )
ON TABLE public.media
FROM anon, authenticated;


-- 3. Allow anonymous visitors to browse media
-- without exposing aggregate ratings
GRANT SELECT (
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
ON TABLE public.media
TO anon;


-- 4. Authenticated users can read all media columns
GRANT SELECT ON TABLE public.media TO authenticated;


-- 5. Anonymous users cannot access reviews
REVOKE ALL PRIVILEGES ON TABLE public.reviews FROM anon;


-- 6. Authenticated users can access reviews,
-- subject to existing RLS policies
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.reviews
TO authenticated;

-- ============================================
-- END
-- ============================================
