-- RADEN KOST audit hardening: role checks, focused RLS policies, and FK indexes.
-- This migration intentionally preserves all operational records and room data.

-- Fail closed when a staff profile is missing, inactive, or has a NULL role.
create or replace function public.staff_set_room_status(
  p_room_id uuid,
  p_status text,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_old_status text;
begin
  if auth.uid() is null then
    raise exception 'Sesi login diperlukan.';
  end if;
  v_role := public.current_staff_role();
  if coalesce(v_role, '') not in ('owner', 'admin', 'receptionist') then
    raise exception 'Akses staf tidak diizinkan.';
  end if;
  if p_status not in ('available', 'occupied', 'reserved', 'maintenance', 'dirty', 'cleaning') then
    raise exception 'Status kamar tidak valid.';
  end if;
  select status into v_old_status from public.rooms where id = p_room_id for update;
  if not found then raise exception 'Kamar tidak ditemukan.'; end if;
  update public.rooms set status = p_status where id = p_room_id;
  insert into public.room_status_history (room_id, old_status, new_status, changed_by, reason)
  values (p_room_id, v_old_status, p_status, auth.uid(), p_reason);
end;
$$;

create or replace function public.approve_public_booking_request(p_request_id uuid)
returns table (booking_id uuid, booking_code text)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_role text;
  v_request public.public_booking_requests%rowtype;
  v_room public.rooms%rowtype;
  v_booking_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'Sesi login diperlukan.'; end if;
  v_role := public.current_staff_role();
  if coalesce(v_role, '') not in ('owner', 'admin') then
    raise exception 'Hanya Owner/Admin yang dapat menyetujui booking online.';
  end if;

  select * into v_request
  from public.public_booking_requests
  where id = p_request_id
  for update;
  if not found or v_request.status <> 'pending_approval' then
    raise exception 'Pengajuan tidak ditemukan atau sudah diproses.';
  end if;

  select * into v_room from public.rooms where id = v_request.room_id for update;
  if not found or not v_room.is_active or v_room.status in ('maintenance', 'dirty', 'cleaning') then
    raise exception 'Kamar sedang tidak dapat dipesan.';
  end if;

  if exists (
    select 1 from public.bookings b
    where b.room_id = v_request.room_id
      and b.status in ('reserved', 'checked_in')
      and b.check_in < v_request.check_out
      and v_request.check_in < b.check_out
  ) then
    raise exception 'Jadwal kamar sudah terisi. Pengajuan belum disetujui.';
  end if;

  insert into public.bookings (
    id, booking_code, room_id, guest_name, phone, check_in, check_out,
    rental_type, duration, rate, discount, total, status, notes, created_by
  ) values (
    v_booking_id, v_request.booking_code, v_request.room_id, v_request.guest_name,
    v_request.phone, v_request.check_in, v_request.check_out, v_request.rental_type,
    v_request.duration, v_request.rate, 0, v_request.total, 'reserved',
    'Booking online RADEN KOST · ' || v_request.booking_code, auth.uid()
  );

  update public.public_booking_requests
  set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(),
      converted_booking_id = v_booking_id
  where id = v_request.id;

  return query select v_booking_id, v_request.booking_code;
end;
$function$;

create or replace function public.reject_public_booking_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_role text;
  v_rows integer;
begin
  if auth.uid() is null then raise exception 'Sesi login diperlukan.'; end if;
  v_role := public.current_staff_role();
  if coalesce(v_role, '') not in ('owner', 'admin') then
    raise exception 'Hanya Owner/Admin yang dapat menolak booking online.';
  end if;

  update public.public_booking_requests
  set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_request_id and status = 'pending_approval';
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then raise exception 'Pengajuan tidak ditemukan atau sudah diproses.'; end if;
end;
$function$;

-- The atomic PMS RPC also fails closed if the staff role lookup returns NULL.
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
  if coalesce(v_role, '') not in ('owner', 'admin', 'receptionist') then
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
      if coalesce(v_role, '') not in ('owner', 'admin') then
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

-- Remove overlapping SELECT policies by separating admin write permissions
-- from staff read permissions. This preserves the original access matrix.
drop policy if exists admins_manage_pricing_settings on public.pricing_settings;
create policy admins_insert_pricing_settings on public.pricing_settings
  for insert to authenticated
  with check ((select public.current_staff_role()) in ('owner', 'admin'));
create policy admins_update_pricing_settings on public.pricing_settings
  for update to authenticated
  using ((select public.current_staff_role()) in ('owner', 'admin'))
  with check ((select public.current_staff_role()) in ('owner', 'admin'));
create policy admins_delete_pricing_settings on public.pricing_settings
  for delete to authenticated
  using ((select public.current_staff_role()) in ('owner', 'admin'));

drop policy if exists owner_manage_profiles on public.profiles;
create policy owner_insert_profiles on public.profiles
  for insert to authenticated
  with check ((select public.current_staff_role()) = 'owner');
create policy owner_update_profiles on public.profiles
  for update to authenticated
  using ((select public.current_staff_role()) = 'owner')
  with check ((select public.current_staff_role()) = 'owner');
create policy owner_delete_profiles on public.profiles
  for delete to authenticated
  using ((select public.current_staff_role()) = 'owner');

drop policy if exists admins_manage_rooms on public.rooms;
create policy admins_insert_rooms on public.rooms
  for insert to authenticated
  with check ((select public.current_staff_role()) in ('owner', 'admin'));
create policy admins_update_rooms on public.rooms
  for update to authenticated
  using ((select public.current_staff_role()) in ('owner', 'admin'))
  with check ((select public.current_staff_role()) in ('owner', 'admin'));
create policy admins_delete_rooms on public.rooms
  for delete to authenticated
  using ((select public.current_staff_role()) in ('owner', 'admin'));

-- Evaluate role/UID lookups once per statement, not once per row.
drop policy if exists room_images_staff_insert on public.room_images;
create policy room_images_staff_insert on public.room_images
  for insert to authenticated
  with check (
    (select public.current_staff_role()) in ('owner', 'admin')
    and created_by = (select auth.uid())
  );

drop policy if exists room_images_staff_update on public.room_images;
create policy room_images_staff_update on public.room_images
  for update to authenticated
  using ((select public.current_staff_role()) in ('owner', 'admin'))
  with check ((select public.current_staff_role()) in ('owner', 'admin'));

drop policy if exists room_images_staff_delete on public.room_images;
create policy room_images_staff_delete on public.room_images
  for delete to authenticated
  using ((select public.current_staff_role()) in ('owner', 'admin'));

-- Add indexes for foreign keys that do not already have a usable leading index.
create index if not exists activity_logs_actor_id_idx on public.activity_logs (actor_id);
create index if not exists bookings_created_by_idx on public.bookings (created_by);
create index if not exists notification_logs_room_id_idx on public.notification_logs (room_id);
create index if not exists payments_recorded_by_idx on public.payments (recorded_by);
create index if not exists pricing_settings_updated_by_idx on public.pricing_settings (updated_by);
create index if not exists public_booking_requests_converted_booking_id_idx on public.public_booking_requests (converted_booking_id);
create index if not exists public_booking_requests_reviewed_by_idx on public.public_booking_requests (reviewed_by);
create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions (user_id);
create index if not exists room_images_created_by_idx on public.room_images (created_by);
create index if not exists room_status_history_changed_by_idx on public.room_status_history (changed_by);
