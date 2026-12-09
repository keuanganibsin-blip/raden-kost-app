-- Room 04 was not present in the original 18-row seed; create it to complete inventory 01-09.
insert into public.rooms
  (room_number, room_type, floor, status, rate_hourly, rate_daily, rate_weekly, rate_monthly, facilities, is_active)
values
  ('04', 'REGULER', 1, 'available', 25000, 225000, 1000000, 2500000, '{}'::text[], true)
on conflict (room_number) do update
set room_type = excluded.room_type,
    floor = excluded.floor,
    status = 'available',
    is_active = true,
    updated_at = now();
