create or replace function public.enforce_minimum_hourly_booking_duration()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.rental_type = 'hourly' and coalesce(new.duration, 0) < 2 then
    raise exception using
      errcode = '22023',
      message = 'Minimal booking per jam adalah 2 jam.';
  end if;

  return new;
end;
$function$;

drop trigger if exists enforce_minimum_hourly_public_requests on public.public_booking_requests;
create trigger enforce_minimum_hourly_public_requests
before insert or update on public.public_booking_requests
for each row
execute function public.enforce_minimum_hourly_booking_duration();

drop trigger if exists enforce_minimum_hourly_bookings on public.bookings;
create trigger enforce_minimum_hourly_bookings
before insert or update on public.bookings
for each row
execute function public.enforce_minimum_hourly_booking_duration();
