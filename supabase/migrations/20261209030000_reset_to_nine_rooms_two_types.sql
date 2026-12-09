-- Reset RADEN KOST room inventory to nine rooms and two room types.
-- Existing booking/payment tables are intentionally untouched; currently empty.
alter table public.rooms
  drop constraint if exists rooms_room_type_check;

alter table public.rooms
  add constraint rooms_room_type_check
  check (room_type = any (array['REGULER'::text, 'EXECUTIVE'::text]));

-- Keep rooms 01-09, make them available, and assign the initial type split.
update public.rooms
set
  room_type = case when room_number between '01' and '05' then 'REGULER' else 'EXECUTIVE' end,
  status = 'available',
  is_active = true,
  note = null,
  updated_at = now()
where room_number between '01' and '09';

-- Remove the extra inventory rows. Related operational tables were verified empty.
delete from public.rooms
where room_number not between '01' and '09';
