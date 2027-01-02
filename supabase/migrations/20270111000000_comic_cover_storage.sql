-- GCD covers are downloaded once by the importer, never hotlinked to visitors.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'comic-covers', 'comic-covers', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do nothing;

-- No client write policies: only the operator's service-role client uploads.
create index if not exists media_comics_title_id_idx
  on public.media (title, id) where media_type = 'comics';
