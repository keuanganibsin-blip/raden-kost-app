create or replace function public.staff_commit_pms_changes(
  p_bookings jsonb default '[]'::jsonb,
  p_payments jsonb default '[]'::jsonb,
  p_rooms jsonb default '[]'::jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_role text;
  v_item jsonb;
  v_id uuid;
  v_rows integer;
begin
  if auth.uid() is null then
    raise exception 'Sesi login diperlukan.';
  end if;

  v_role := public.current_staff_role();
  if v_role not in ('owner', 'admin', 'receptionist') then
    raise exception 'Akses staf tidak diizinkan.';
  end if;

  if jsonb_typeof(p_bookings) <> 'array'
    or jsonb_typeof(p_payments) <> 'array'
    or jsonb_typeof(p_rooms) <> 'array' then
    raise exception 'Format perubahan data tidak valid.';
  end if;

  for v_item in select value from jsonb_array_elements(p_bookings)
  loop
    v_id := (v_item->>'id')::uuid;
    if v_item->>'operation' = 'insert' then
      insert into public.bookings (
        id, booking_code, room_id, guest_name, phone, id_number,
        check_in, check_out, rental_type, duration, rate, discount,
        total, status, notes, created_by
      ) values (
        v_id, v_item->>'booking_code', (v_item->>'room_id')::uuid,
        v_item->>'guest_name', v_item->>'phone', nullif(v_item->>'id_number',''),
        (v_item->>'check_in')::timestamptz, (v_item->>'check_out')::timestamptz,
        v_item->>'rental_type', (v_item->>'duration')::integer,
        (v_item->>'rate')::bigint, (v_item->>'discount')::bigint,
        (v_item->>'total')::bigint, v_item->>'status',
        nullif(v_item->>'notes',''), auth.uid()
      );
    elsif v_item->>'operation' = 'update' then
      update public.bookings set
        booking_code = v_item->>'booking_code',
        room_id = (v_item->>'room_id')::uuid,
        guest_name = v_item->>'guest_name',
        phone = v_item->>'phone',
        id_number = nullif(v_item->>'id_number',''),
        check_in = (v_item->>'check_in')::timestamptz,
        check_out = (v_item->>'check_out')::timestamptz,
        rental_type = v_item->>'rental_type',
        duration = (v_item->>'duration')::integer,
        rate = (v_item->>'rate')::bigint,
        discount = (v_item->>'discount')::bigint,
        total = (v_item->>'total')::bigint,
        status = v_item->>'status',
        notes = nullif(v_item->>'notes','')
      where id = v_id;
      get diagnostics v_rows = row_count;
      if v_rows <> 1 then
        raise exception 'Booking % tidak ditemukan atau tidak dapat diubah.', v_id;
      end if;
    else
      raise exception 'Jenis perubahan booking tidak dikenal.';
    end if;
  end loop;

  insert into public.payments (
    id, payment_code, booking_id, paid_at, amount, method, kind, notes, recorded_by
  )
  select x.id, x.payment_code, x.booking_id, x.paid_at, x.amount,
         x.method, x.kind, x.notes, auth.uid()
  from jsonb_to_recordset(p_payments) as x(
    id uuid, payment_code text, booking_id uuid, paid_at timestamptz,
    amount bigint, method text, kind text, notes text
  );

  for v_item in select value from jsonb_array_elements(p_rooms)
  loop
    v_id := (v_item->>'id')::uuid;

    if v_item ? 'status' and v_item->>'status' is not null then
      perform public.staff_set_room_status(
        v_id, v_item->>'status', coalesce(v_item->>'reason', 'Perubahan status melalui aplikasi RADEN KOST')
      );
    end if;

    if v_item ? 'rate_hourly' then
      if v_role not in ('owner', 'admin') then
        raise exception 'Hanya Owner/Admin yang dapat mengubah tarif kamar.';
      end if;
      update public.rooms set
        rate_hourly = (v_item->>'rate_hourly')::bigint,
        rate_daily = (v_item->>'rate_daily')::bigint,
        rate_weekly = (v_item->>'rate_weekly')::bigint,
        rate_monthly = (v_item->>'rate_monthly')::bigint
      where id = v_id;
      get diagnostics v_rows = row_count;
      if v_rows <> 1 then
        raise exception 'Kamar % tidak ditemukan atau tarif tidak dapat diubah.', v_id;
      end if;
    end if;
  end loop;
end;
$function$;

revoke all on function public.staff_commit_pms_changes(jsonb, jsonb, jsonb) from public;
revoke all on function public.staff_commit_pms_changes(jsonb, jsonb, jsonb) from anon;
grant execute on function public.staff_commit_pms_changes(jsonb, jsonb, jsonb) to authenticated;