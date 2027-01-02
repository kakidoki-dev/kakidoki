alter table public.reviews
  add column read_before boolean not null default false,
  add column read_on date;
