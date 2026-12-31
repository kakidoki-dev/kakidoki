-- 1. Slurs are refused in names and in everything readers write.
-- The patterns below are a moderation blocklist. Add more at any time with:
--   insert into public.blocked_terms (pattern) values ('\mword\M');
-- \m and \M mark the start and end of a word. Patterns without them also match
-- inside longer words, so they are kept for terms that are never harmless.
create table public.blocked_terms (
  pattern text primary key,
  created_at timestamptz not null default now()
);

alter table public.blocked_terms enable row level security;
revoke all privileges on table public.blocked_terms
  from public, anon, authenticated;

insert into public.blocked_terms (pattern) values
  ('(?<!s)n+i+gg+(er|uh|let|a(?!rd))'),
  ('f+a+gg+[oi]+t'),
  ('sand ?n+i+g+er'),
  ('porch ?monk(ey|ies)'),
  ('towel ?head'),
  ('rag ?heads?\M'),
  ('ching ?chong'),
  ('\mn+i+gg+s?\M'),
  ('\mf+a+g+s?\M'),
  ('(?<!(ni|wo|\mo) )\mk[iy]kes?\M'),
  ('\mchinks?\M(?! in\M)'),
  ('\mchinam[ae]n\M'),
  ('\mgooks?\M'),
  ('\mspics?\M'),
  ('\mwetbacks?\M'),
  ('\mbeaners?\M'),
  ('(?<!maine )\mcoons?\M'),
  ('\mjaps\M'),
  ('\mjigaboos?\M'),
  ('\mdark(ie|ey)s?\M'),
  ('\mpakis?\M'),
  ('\mkaff?irs?\M(?! lime)'),
  ('\mtrann(y|ies)\M'),
  ('\mtroons?\M'),
  ('\mshemales?\M'),
  ('(?<!van )\mdykes?\M'),
  ('\mretard(s|ed|eds)?\M');

create or replace function public.is_language_allowed(p_text text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  plain text;
  swapped text;
begin
  -- Undo accents, invisible characters and look-alike letters.
  plain := lower(normalize(coalesce(p_text, ''), NFKD));
  plain := regexp_replace(
    plain,
    U&'[\0300-\036F\00AD\200B-\200F\2060\FEFF]', '', 'g'
  );
  plain := translate(
    plain,
    U&'\0430\0435\043E\0440\0441\0443\0445\0456\0455\043A', 'aeopcyxisk'
  );
  swapped := translate(plain, '013457@$', 'oieastas');
  swapped := regexp_replace(swapped, '([a-z])[!|](?=[a-z])', '\1i', 'g');

  -- Both spellings are checked, because "5" and "@" are often meant literally.
  foreach plain in array array[plain, swapped] loop
    plain := regexp_replace(plain, '[^a-z]+', ' ', 'g');
    plain := regexp_replace(plain, '([a-z])\1{2,}', '\1\1', 'g');

    if exists (
      select 1
      from public.blocked_terms t
      cross join (values
        (plain),
        -- Letters spaced out one by one.
        (regexp_replace(plain, '\m([a-z]) (?=[a-z]\M)', '\1', 'g'))
      ) as spelling(words)
      where spelling.words ~ t.pattern
    ) then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

revoke all on function public.is_language_allowed(text) from public;
grant execute on function public.is_language_allowed(text)
  to anon, authenticated;

-- Checks the columns named by the trigger, and only when they change, so older
-- rows never stop someone from saving something else.
create or replace function public.reject_blocked_language()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  field text;
  old_row jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end;
begin
  foreach field in array tg_argv loop
    if (to_jsonb(new) ->> field) is distinct from (old_row ->> field)
      and not public.is_language_allowed(to_jsonb(new) ->> field)
    then
      raise exception 'blocked_language' using errcode = '22023';
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.reject_blocked_language()
  from public, anon, authenticated;

create trigger reject_blocked_language_trigger
  before insert or update on public.profiles
  for each row execute function
    public.reject_blocked_language('username', 'display_name', 'bio');

create trigger reject_blocked_language_trigger
  before insert or update on public.reviews
  for each row execute function public.reject_blocked_language('review_text');

create trigger reject_blocked_language_trigger
  before insert or update on public.chapter_comments
  for each row execute function public.reject_blocked_language('body');

create trigger reject_blocked_language_trigger
  before insert or update on public.reader_lists
  for each row execute function
    public.reject_blocked_language('title', 'description');

-- 2. Reactions to chapter comments.
create table public.chapter_comment_reactions (
  comment_id uuid not null
    references public.chapter_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction_type text not null
    check (reaction_type in ('heart', 'sad', 'funny', 'angry')),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create index chapter_comment_reactions_user_idx
  on public.chapter_comment_reactions(user_id);

alter table public.chapter_comment_reactions enable row level security;
revoke all privileges on table public.chapter_comment_reactions
  from public, anon, authenticated;
grant select, insert, update, delete
  on table public.chapter_comment_reactions to authenticated;

-- The comment's own rules apply, so locked chapters stay hidden here too.
create policy "Reactions follow the comment"
  on public.chapter_comment_reactions for select
  to authenticated
  using (
    exists (select 1 from public.chapter_comments c where c.id = comment_id)
  );

create policy "Readers react to other readers' comments"
  on public.chapter_comment_reactions for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.chapter_comments c
      where c.id = comment_id and c.user_id <> (select auth.uid())
    )
  );

create policy "Readers change their own comment reaction"
  on public.chapter_comment_reactions for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.chapter_comments c
      where c.id = comment_id and c.user_id <> (select auth.uid())
    )
  );

create policy "Readers remove their own comment reaction"
  on public.chapter_comment_reactions for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- 3. Totals of the reactions a reader got on their reviews and comments.
create or replace function public.profile_reactions(p_user_id uuid)
returns table (reaction_type text, total bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select received.reaction_type, count(*)
  from (
    select x.reaction_type, r.media_id
    from public.review_reactions x
    join public.reviews r on r.id = x.review_id
    where r.user_id = p_user_id
    union all
    select x.reaction_type, c.media_id
    from public.chapter_comment_reactions x
    join public.chapter_comments c on c.id = x.comment_id
    where c.user_id = p_user_id
  ) received
  join public.media m on m.id = received.media_id
  where m.content_rating <> 'adult' or (select public.adult_content_enabled())
  group by received.reaction_type;
$$;

revoke all on function public.profile_reactions(uuid) from public, anon;
grant execute on function public.profile_reactions(uuid) to authenticated;
