-- Reset RADEN KOST room inventory to nine rooms and two room types.
-- Existing booking/payment tables are intentionally untouched; currently empty.
alter table public.rooms
  drop constraint if exists rooms_room_type_check;

-- Remove the extra inventory rows before applying the narrowed room-type constraint.
-- Related operational tables were verified empty before this reset.
delete from public.rooms
where room_number not between '01' and '09';

update public.rooms
set
  room_type = case when room_number between '01' and '05' then 'REGULER' else 'EXECUTIVE' end,
  status = 'available',
  is_active = true,
  note = null,
  updated_at = now()
where room_number between '01' and '09';

alter table public.rooms
  add constraint rooms_room_type_check
  check (room_type = any (array['REGULER'::text, 'EXECUTIVE'::text]));
