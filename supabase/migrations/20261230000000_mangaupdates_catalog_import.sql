create or replace function public.add_mangaupdates_series(
  p_series_id text,
  p_title text,
  p_alternative_titles text[],
  p_description text,
  p_cover_url text,
  p_release_year integer,
  p_completed boolean,
  p_status_text text,
  p_source_type text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text;
  v_media_type public.media_type;
  v_status public.media_status;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.review_moderators rm
    where rm.user_id = auth.uid()
  ) then
    raise exception 'Only moderators can add catalog titles';
  end if;

  if p_series_id !~ '^[0-9]+$' then
    raise exception 'Invalid MangaUpdates series ID';
  end if;

  if length(trim(coalesce(p_title, ''))) = 0 then
    raise exception 'Title is required';
  end if;

  v_media_type :=
    case lower(coalesce(p_source_type, ''))
      when 'manga' then 'manga'::public.media_type
      when 'manhwa' then 'manhwa'::public.media_type
      when 'manhua' then 'manhua'::public.media_type
      when 'novel' then 'light_novel'::public.media_type
      else null
    end;

  if v_media_type is null then
    raise exception 'Unsupported MangaUpdates series type';
  end if;

  v_status :=
    case
      when coalesce(p_completed, false) then 'completed'::public.media_status
      when lower(coalesce(p_status_text, '')) like '%hiatus%' then 'hiatus'::public.media_status
      when lower(coalesce(p_status_text, '')) like '%cancel%' then 'cancelled'::public.media_status
      when lower(coalesce(p_status_text, '')) like '%ongoing%'
        or lower(coalesce(p_status_text, '')) like '%publishing%'
        then 'publishing'::public.media_status
      else null
    end;

  v_slug :=
    lower(
      trim(
        both '-'
        from regexp_replace(trim(p_title), '[^a-zA-Z0-9]+', '-', 'g')
      )
    );

  if v_slug = '' then
    v_slug := 'series';
  end if;

  v_slug := left(v_slug, 160) || '-mu-' || p_series_id;

  insert into public.media (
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
    external_id
  )
  values (
    trim(p_title),
    coalesce(p_alternative_titles, '{}'::text[]),
    v_slug,
    nullif(trim(coalesce(p_description, '')), ''),
    v_media_type,
    v_status,
    'teen'::public.content_rating,
    nullif(trim(coalesce(p_cover_url, '')), ''),
    p_release_year,
    'mangaupdates',
    p_series_id
  )
  on conflict (external_source, external_id) do nothing
  returning slug into v_slug;

  if v_slug is null then
    select m.slug
    into v_slug
    from public.media m
    where m.external_source = 'mangaupdates'
      and m.external_id = p_series_id;
  end if;

  return v_slug;
end;
$$;

revoke all on function public.add_mangaupdates_series(
  text,
  text,
  text[],
  text,
  text,
  integer,
  boolean,
  text,
  text
) from public, anon;

grant execute on function public.add_mangaupdates_series(
  text,
  text,
  text[],
  text,
  text,
  integer,
  boolean,
  text,
  text
) to authenticated;
