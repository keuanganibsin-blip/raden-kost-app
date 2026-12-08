do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_no_overlapping_room_stays'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_no_overlapping_room_stays
      exclude using gist (
        room_id with =,
        tstzrange(check_in, check_out, '[)') with &&
      )
      where (status in ('reserved', 'checked_in'));
  end if;
end
$$;

create unique index if not exists bookings_booking_code_unique
  on public.bookings (booking_code);
create unique index if not exists payments_payment_code_unique
  on public.payments (payment_code);