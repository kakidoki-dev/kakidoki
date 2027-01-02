create table public.chapter_comment_upvotes (
  comment_id uuid not null references public.chapter_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create index chapter_comment_upvotes_user_idx on public.chapter_comment_upvotes(user_id);
alter table public.chapter_comment_upvotes enable row level security;
revoke all on public.chapter_comment_upvotes from public, anon, authenticated;
grant select, insert, delete on public.chapter_comment_upvotes to authenticated;

create policy "Upvotes follow visible chapter comments"
  on public.chapter_comment_upvotes for select to authenticated
  using (exists (select 1 from public.chapter_comments c where c.id = comment_id));

create policy "Readers upvote other readers' visible comments"
  on public.chapter_comment_upvotes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.chapter_comments c
      where c.id = comment_id and c.user_id <> (select auth.uid())
    )
  );

create policy "Readers remove their own upvotes"
  on public.chapter_comment_upvotes for delete to authenticated
  using (user_id = (select auth.uid()));

-- Invoker security preserves chapter progress, adult-content and block policies.
-- Aggregate and rank before limiting, including votes beyond PostgREST's row cap.
create function public.chapter_discussion_comments(
  p_media_id uuid,
  p_sort text default 'newest',
  p_offset integer default 0
)
returns table (
  id uuid, user_id uuid, chapter numeric, body text, created_at timestamptz,
  upvotes bigint, upvoted_by_me boolean
)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.user_id, c.chapter, c.body, c.created_at,
    votes.total, votes.mine
  from public.chapter_comments c
  cross join lateral (
    select count(*) as total,
      coalesce(bool_or(v.user_id = (select auth.uid())), false) as mine
    from public.chapter_comment_upvotes v where v.comment_id = c.id
  ) votes
  where c.media_id = p_media_id
  order by c.chapter desc,
    case when p_sort = 'top' then votes.total end desc nulls last,
    c.created_at desc, c.id
  limit 101
  offset least(greatest(coalesce(p_offset, 0), 0), 99900);
$$;

revoke all on function public.chapter_discussion_comments(uuid, text, integer) from public, anon;
grant execute on function public.chapter_discussion_comments(uuid, text, integer) to authenticated;
