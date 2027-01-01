create or replace function public.top_reviewers(
  p_limit integer default 5
)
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
    p.username,
    p.display_name,
    p.avatar_url,
    count(*) as reviews,
    count(*) filter (
      where r.created_at >= (
        date_trunc(
          'month',
          now() at time zone 'Asia/Manila'
        ) at time zone 'Asia/Manila'
      )
      and r.created_at < (
        (
          date_trunc(
            'month',
            now() at time zone 'Asia/Manila'
          ) + interval '1 month'
        ) at time zone 'Asia/Manila'
      )
    ) as recent_reviews

  from public.reviews r
  join public.profiles p on p.id = r.user_id
  join public.media m on m.id = r.media_id

  where trim(coalesce(r.review_text, '')) <> ''
    and m.content_rating <> 'adult'
    and r.user_id not in (
      select public.hidden_user_ids()
    )

  group by p.id

  order by
    recent_reviews desc,
    reviews desc,
    p.username

  limit least(greatest(p_limit, 0), 50);
$$;
