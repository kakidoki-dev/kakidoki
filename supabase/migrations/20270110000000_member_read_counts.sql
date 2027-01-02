drop function public.media_stats(uuid[]);

create function public.media_stats(p_media_ids uuid[])
returns table (
  media_id uuid,
  views bigint,
  likes bigint,
  readers bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    coalesce(v.views, 0),
    (select count(*) from public.media_likes l where l.media_id = m.id),
    (
      select count(*)
      from (
        select l.user_id
        from public.reading_logs l
        where l.media_id = m.id
          and l.status = 'completed'
        union
        select r.user_id
        from public.reviews r
        where r.media_id = m.id
          and r.rating is not null
      ) read_members
    )
  from public.media m
  left join public.media_views v on v.media_id = m.id
  where m.id = any (p_media_ids[1:200])
    and (m.content_rating <> 'adult' or public.adult_content_enabled());
$$;

revoke all on function public.media_stats(uuid[]) from public;
grant execute on function public.media_stats(uuid[]) to anon, authenticated;

notify pgrst, 'reload schema';
