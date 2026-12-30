
-- Fix automatic username generation.
-- Usernames must be between 3 and 24 characters.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_username text;
begin
  generated_username :=
    'user_' || left(replace(new.id::text, '-', ''), 19);

  insert into public.profiles (
    id,
    username,
    display_name
  )
  values (
    new.id,
    generated_username,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      'New Reader'
    )
  );

  return new;
end;
$$;
