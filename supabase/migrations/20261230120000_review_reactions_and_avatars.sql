-- Records what was set up by hand on the live project, so that a new copy of
-- the database gets it too. Anything that already exists is left as it is.

-- 1. Reactions to reviews.
create table if not exists public.review_reactions (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction_type text not null
    check (reaction_type in ('heart', 'sad', 'funny', 'angry')),
  created_at timestamptz not null default now(),
  constraint one_reaction_per_user_per_review unique (review_id, user_id)
);

create index if not exists review_reactions_review_idx
  on public.review_reactions(review_id);

alter table public.review_reactions enable row level security;
revoke all privileges on table public.review_reactions
  from public, anon, authenticated;
grant select, insert, update, delete on table public.review_reactions
  to authenticated;

-- 2. Public bucket for profile pictures: 5 MB, JPG, PNG or WebP.
insert into storage.buckets
  (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars', 'avatars', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- 3. Access rules for both.
do $$
declare
  rule record;
begin
  for rule in
    select * from (values
      (
        'public', 'review_reactions',
        'Authenticated users can view review reactions',
        'for select to authenticated using (true)'
      ),
      (
        'public', 'review_reactions',
        'Users can add one reaction to another user''s review',
        'for insert to authenticated with check (
          user_id = (select auth.uid())
          and exists (
            select 1 from public.reviews r
            where r.id = review_id and r.user_id <> (select auth.uid())
          )
        )'
      ),
      (
        'public', 'review_reactions',
        'Users can change their own review reaction',
        'for update to authenticated
        using (user_id = (select auth.uid()))
        with check (
          user_id = (select auth.uid())
          and exists (
            select 1 from public.reviews r
            where r.id = review_id and r.user_id <> (select auth.uid())
          )
        )'
      ),
      (
        'public', 'review_reactions',
        'Users can remove their own review reaction',
        'for delete to authenticated using (user_id = (select auth.uid()))'
      ),
      (
        'storage', 'objects',
        'Avatar images are publicly viewable',
        'for select to anon, authenticated using (bucket_id = ''avatars'')'
      ),
      (
        'storage', 'objects',
        'Users can upload their own avatars',
        'for insert to authenticated with check (
          bucket_id = ''avatars''
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )'
      ),
      (
        'storage', 'objects',
        'Users can update their own avatars',
        'for update to authenticated
        using (
          bucket_id = ''avatars''
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )
        with check (
          bucket_id = ''avatars''
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )'
      ),
      (
        'storage', 'objects',
        'Users can delete their own avatars',
        'for delete to authenticated using (
          bucket_id = ''avatars''
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )'
      )
    ) as rules(schema_name, table_name, policy_name, body)
  loop
    if not exists (
      select 1 from pg_policies p
      where p.schemaname = rule.schema_name
        and p.tablename = rule.table_name
        and p.policyname = rule.policy_name
    ) then
      execute format(
        'create policy %I on %I.%I %s',
        rule.policy_name, rule.schema_name, rule.table_name, rule.body
      );
    end if;
  end loop;
end;
$$;

-- 4. Only signed-in moderators can use this, so visitors never need it.
revoke all on function public.flag_review_for_moderation(uuid) from anon;
