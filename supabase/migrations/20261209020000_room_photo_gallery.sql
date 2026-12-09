-- Per-room photo gallery for public booking and staff room management.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-photos', 'room-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.room_images (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  storage_path text not null unique,
  caption text,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists room_images_room_sort_idx
  on public.room_images (room_id, sort_order, created_at);

alter table public.room_images enable row level security;
revoke all on public.room_images from public;
grant select on public.room_images to anon, authenticated;
grant insert, update, delete on public.room_images to authenticated;

drop policy if exists room_images_public_read on public.room_images;
create policy room_images_public_read on public.room_images
  for select to anon, authenticated using (true);

drop policy if exists room_images_staff_insert on public.room_images;
create policy room_images_staff_insert on public.room_images
  for insert to authenticated
  with check (public.current_staff_role() in ('owner', 'admin') and created_by = auth.uid());

drop policy if exists room_images_staff_update on public.room_images;
create policy room_images_staff_update on public.room_images
  for update to authenticated
  using (public.current_staff_role() in ('owner', 'admin'))
  with check (public.current_staff_role() in ('owner', 'admin'));

drop policy if exists room_images_staff_delete on public.room_images;
create policy room_images_staff_delete on public.room_images
  for delete to authenticated
  using (public.current_staff_role() in ('owner', 'admin'));

drop policy if exists room_photos_public_read on storage.objects;
create policy room_photos_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'room-photos');

drop policy if exists room_photos_staff_insert on storage.objects;
create policy room_photos_staff_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'room-photos' and public.current_staff_role() in ('owner', 'admin'));

drop policy if exists room_photos_staff_delete on storage.objects;
create policy room_photos_staff_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'room-photos' and public.current_staff_role() in ('owner', 'admin'));
