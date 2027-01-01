-- Use the username selected during signup when it is valid.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_username text;
  requested_username text;
begin
  generated_username := 'user_' || left(replace(new.id::text, '-', ''), 19);
  requested_username := lower(trim(new.raw_user_meta_data ->> 'username'));

  if requested_username ~ '^[a-z0-9_]{3,24}$' then
    generated_username := requested_username;
  end if;

  insert into public.profiles (id, username, display_name)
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
