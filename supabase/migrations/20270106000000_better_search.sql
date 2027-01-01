-- Search by other titles and display names, with the closest matches first.
-- These run with the reader's own permissions, so 18+ titles stay hidden.

-- Ignores capitals, accents and punctuation.
create or replace function public.search_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      regexp_replace(
        normalize(lower(coalesce(p_text, '')), nfkd),
        '[''’`' || U&'\0300-\036F' || ']', '', 'g'
      ),
      '[[:punct:][:space:]]+', ' ', 'g'
    )
  );
$$;

revoke all on function public.search_text(text) from public;
grant execute on function public.search_text(text)
  to anon, authenticated, service_role;

create or replace function public.search_names(p_title text, p_others text[])
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array_agg(public.search_text(n.name) order by n.position)
  from unnest(array[p_title] || p_others) with ordinality as n(name, position);
$$;

revoke all on function public.search_names(text, text[]) from public;
grant execute on function public.search_names(text, text[])
  to anon, authenticated, service_role;

-- Kept up to date by the database, so a search only has to compare text.
alter table public.media
  add column search_names text[]
  generated always as (public.search_names(title, alternative_titles)) stored;

grant select (search_names) on table public.media to anon;

-- also_known_as is the other title that matched, when the main one did not.
create or replace function public.search_media(
  p_query text,
  p_limit integer default 8
)
returns table (id uuid, title text, cover_url text, also_known_as text)
language sql
stable
set search_path = ''
as $$
  with wanted as (
    select q.text, string_to_array(q.text, ' ') as words,
      -- Japanese, Chinese and Korean titles don't put spaces between words.
      case when q.text ~ '[^ -~]' then '%' else '% ' end as before
    from (select public.search_text(left(p_query, 100)) as text) q
    where q.text <> ''
  ),
  names as (
    select m.id, m.title, m.cover_url, m.alternative_titles,
      n.text, n.position
    from public.media m
    cross join lateral unnest(m.search_names)
      with ordinality as n(text, position)
  ),
  matches as (
    select distinct on (n.id)
      n.id, n.title, n.cover_url, n.text,
      -- Position 1 is the main title, so this is empty for it.
      n.alternative_titles[n.position::integer - 1] as also_known_as,
      r.rank
    from names n
    cross join wanted w
    cross join lateral (
      select (
        case
          when n.text = w.text then 0
          when n.text like w.text || '%' then 2
          when ' ' || n.text like w.before || w.text || '%' then 4
          else 6
        end
      ) + (n.position > 1)::integer as rank
    ) r
    where not exists (
      select 1 from unnest(w.words) as word
      where ' ' || n.text not like w.before || word || '%'
    )
    order by n.id, r.rank, n.position
  )
  select x.id, x.title, x.cover_url, x.also_known_as
  from matches x
  order by x.rank, length(x.text), x.title
  limit least(greatest(p_limit, 0), 200);
$$;

revoke all on function public.search_media(text, integer) from public;
grant execute on function public.search_media(text, integer)
  to anon, authenticated;

create or replace function public.search_readers(
  p_query text,
  p_limit integer default 8
)
returns table (id uuid, username text, display_name text, avatar_url text)
language sql
stable
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.profiles p
  cross join (
    select public.search_text(left(p_query, 100)) as text
  ) w
  cross join lateral (
    select public.search_text(p.username) as username,
      public.search_text(p.display_name) as name
  ) t
  where w.text <> ''
    and (strpos(t.username, w.text) > 0 or strpos(t.name, w.text) > 0)
  order by
    case
      when w.text in (t.username, t.name) then 0
      when strpos(t.username, w.text) = 1 or strpos(t.name, w.text) = 1 then 1
      else 2
    end,
    p.display_name, p.username
  limit least(greatest(p_limit, 0), 50);
$$;

revoke all on function public.search_readers(text, integer) from public;
grant execute on function public.search_readers(text, integer)
  to anon, authenticated;
