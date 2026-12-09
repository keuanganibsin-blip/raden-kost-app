-- Public guest booking portal for RADEN KOST.
-- Public visitors can only call narrowly-scoped RPCs; private guest/financial tables remain protected.

create table if not exists public.public_booking_requests (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique,
  room_id uuid not null references public.rooms(id) on delete restrict,
  guest_name text not null check (char_length(btrim(guest_name)) between 2 and 100),
  phone text not null check (char_length(regexp_replace(phone, '[^0-9]', '', 'g')) between 8 and 20),
  check_in timestamptz not null,
  check_out timestamptz not null,
  rental_type text not null check (rental_type in ('hourly', 'daily', 'weekly', 'monthly')),
  duration integer not null check (duration between 1 and 90),
  rate bigint not null check (rate > 0),
  total bigint not null check (total > 0),
  notes text check (notes is null or char_length(notes) <= 500),
  status text not null default 'pending_approval'
    check (status in ('pending_approval', 'approved', 'rejected', 'cancelled')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  converted_booking_id uuid references public.bookings(id),
  created_at timestamptz not null default now(),
  constraint public_booking_requests_valid_period check (check_out > check_in)
);

-- Private throttling data; this schema is not exposed through the Supabase Data API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.public_booking_rate_limits (
  id bigint generated always as identity primary key,
  client_ip inet,
  phone_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists public_booking_rate_limits_ip_created_idx
  on private.public_booking_rate_limits (client_ip, created_at desc);
create index if not exists public_booking_rate_limits_phone_created_idx
  on private.public_booking_rate_limits (phone_hash, created_at desc);
alter table private.public_booking_rate_limits enable row level security;
revoke all on table private.public_booking_rate_limits from public, anon, authenticated;

create index if not exists public_booking_requests_status_created_idx
  on public.public_booking_requests (status, created_at desc);
create index if not exists public_booking_requests_room_period_idx
  on public.public_booking_requests (room_id, check_in, check_out);

alter table public.public_booking_requests enable row level security;
revoke all on table public.public_booking_requests from anon, authenticated;
grant select on table public.public_booking_requests to authenticated;

drop policy if exists staff_read_public_booking_requests on public.public_booking_requests;
create policy staff_read_public_booking_requests
  on public.public_booking_requests
  for select to authenticated
  using (public.current_staff_role() in ('owner', 'admin', 'receptionist'));

create or replace function public.get_public_room_catalog(
  p_check_in timestamptz default null,
  p_check_out timestamptz default null
)
returns table (
  room_id uuid,
  room_number text,
  room_type text,
  floor integer,
  facilities text[],
  rate_hourly bigint,
  rate_daily bigint,
  rate_weekly bigint,
  rate_monthly bigint,
  is_available boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if (p_check_in is null) <> (p_check_out is null) then
    raise exception 'Tanggal dan jam check-in/check-out harus diisi berpasangan.';
  end if;
  if p_check_in is not null and p_check_out <= p_check_in then
    raise exception 'Waktu check-out harus setelah check-in.';
  end if;
  if p_check_in is not null and p_check_in < now() - interval '5 minutes' then
    raise exception 'Waktu check-in tidak boleh di masa lalu.';
  end if;

  return query
  select
    r.id,
    r.room_number,
    r.room_type,
    r.floor,
    coalesce(r.facilities, array[]::text[]),
    r.rate_hourly,
    r.rate_daily,
    r.rate_weekly,
    r.rate_monthly,
    (
      r.status not in ('maintenance', 'dirty', 'cleaning')
      and case
        when p_check_in is null then r.status = 'available'
        else not exists (
          select 1
          from public.bookings b
          where b.room_id = r.id
            and b.status in ('reserved', 'checked_in')
            and b.check_in < p_check_out
            and p_check_in < b.check_out
        )
      end
    )
  from public.rooms r
  where r.is_active = true
  order by r.room_number;
end;
$function$;

create or replace function public.submit_public_booking_request(
  p_room_id uuid,
  p_guest_name text,
  p_phone text,
  p_check_in timestamptz,
  p_rental_type text,
  p_duration integer,
  p_notes text default null
)
returns table (
  booking_code text,
  check_out timestamptz,
  rate bigint,
  total bigint,
  status text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room public.rooms%rowtype;
  v_rate bigint;
  v_check_out timestamptz;
  v_code text;
  v_phone text;
  v_headers jsonb;
  v_ip inet;
  v_attempt_count integer;
begin
  if char_length(btrim(coalesce(p_guest_name, ''))) not between 2 and 100 then
    raise exception 'Nama harus terdiri dari 2 sampai 100 karakter.';
  end if;
  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if char_length(v_phone) not between 8 and 20 then
    raise exception 'Nomor WhatsApp tidak valid.';
  end if;
  if p_check_in is null or p_check_in < now() then
    raise exception 'Waktu check-in harus sekarang atau waktu mendatang.';
  end if;
  v_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  begin
    v_ip := nullif(split_part(coalesce(v_headers->>'x-forwarded-for', ''), ',', 1), '')::inet;
  exception when invalid_text_representation then
    v_ip := null;
  end;

  select count(*) into v_attempt_count
  from private.public_booking_rate_limits
  where phone_hash = md5(v_phone)
    and created_at > now() - interval '10 minutes';
  if v_attempt_count >= 3 then
    raise exception 'Terlalu banyak pengajuan dari nomor ini. Silakan coba lagi beberapa menit kemudian.';
  end if;

  if v_ip is not null then
    select count(*) into v_attempt_count
    from private.public_booking_rate_limits
    where client_ip = v_ip
      and created_at > now() - interval '10 minutes';
    if v_attempt_count >= 8 then
      raise exception 'Terlalu banyak pengajuan dari jaringan ini. Silakan coba lagi beberapa menit kemudian.';
    end if;
  end if;

  insert into private.public_booking_rate_limits (client_ip, phone_hash)
  values (v_ip, md5(v_phone));
  delete from private.public_booking_rate_limits
  where created_at < now() - interval '1 day';

  if p_duration is null or p_duration not between 1 and 90 then
    raise exception 'Durasi sewa tidak valid.';
  end if;
  if p_notes is not null and char_length(p_notes) > 500 then
    raise exception 'Catatan maksimal 500 karakter.';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id and is_active = true;

  if not found then
    raise exception 'Kamar tidak ditemukan atau tidak tersedia.';
  end if;
  if v_room.status in ('maintenance', 'dirty', 'cleaning') then
    raise exception 'Kamar sedang tidak dapat dipesan.';
  end if;

  v_rate := case p_rental_type
    when 'hourly' then v_room.rate_hourly
    when 'daily' then v_room.rate_daily
    when 'weekly' then v_room.rate_weekly
    when 'monthly' then v_room.rate_monthly
    else null
  end;
  if v_rate is null or v_rate <= 0 then
    raise exception 'Jenis sewa tidak valid.';
  end if;

  v_check_out := case p_rental_type
    when 'hourly' then p_check_in + make_interval(hours => p_duration)
    when 'daily' then p_check_in + make_interval(days => p_duration)
    when 'weekly' then p_check_in + make_interval(days => p_duration * 7)
    when 'monthly' then ((p_check_in at time zone 'Asia/Jakarta') + make_interval(months => p_duration)) at time zone 'Asia/Jakarta'
  end;

  if exists (
    select 1 from public.bookings b
    where b.room_id = p_room_id
      and b.status in ('reserved', 'checked_in')
      and b.check_in < v_check_out
      and p_check_in < b.check_out
  ) then
    raise exception 'Kamar sudah memiliki reservasi pada rentang waktu tersebut.';
  end if;

  v_code := 'RK-' || to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into public.public_booking_requests (
    booking_code, room_id, guest_name, phone, check_in, check_out,
    rental_type, duration, rate, total, notes
  ) values (
    v_code, p_room_id, btrim(p_guest_name), v_phone, p_check_in, v_check_out,
    p_rental_type, p_duration, v_rate, v_rate * p_duration, nullif(btrim(coalesce(p_notes, '')), '')
  );

  return query select v_code, v_check_out, v_rate, v_rate * p_duration, 'pending_approval'::text;
end;
$function$;

create or replace function public.get_public_booking_status(
  p_booking_code text,
  p_phone_last4 text
)
returns table (
  booking_code text,
  status text,
  room_number text,
  check_in timestamptz,
  check_out timestamptz,
  rental_type text,
  duration integer,
  total bigint,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    q.booking_code,
    q.status,
    r.room_number,
    q.check_in,
    q.check_out,
    q.rental_type,
    q.duration,
    q.total,
    q.created_at
  from public.public_booking_requests q
  join public.rooms r on r.id = q.room_id
  where upper(q.booking_code) = upper(btrim(coalesce(p_booking_code, '')))
    and char_length(coalesce(p_phone_last4, '')) = 4
    and right(regexp_replace(q.phone, '[^0-9]', '', 'g'), 4) = p_phone_last4;
$function$;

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
  if v_role not in ('owner', 'admin') then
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
  if v_role not in ('owner', 'admin') then
    raise exception 'Hanya Owner/Admin yang dapat menolak booking online.';
  end if;

  update public.public_booking_requests
  set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_request_id and status = 'pending_approval';
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then raise exception 'Pengajuan tidak ditemukan atau sudah diproses.'; end if;
end;
$function$;

revoke all on function public.get_public_room_catalog(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.submit_public_booking_request(uuid, text, text, timestamptz, text, integer, text) from public, anon, authenticated;
revoke all on function public.get_public_booking_status(text, text) from public, anon, authenticated;
revoke all on function public.approve_public_booking_request(uuid) from public, anon, authenticated;
revoke all on function public.reject_public_booking_request(uuid) from public, anon, authenticated;

grant execute on function public.get_public_room_catalog(timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.submit_public_booking_request(uuid, text, text, timestamptz, text, integer, text) to anon, authenticated;
grant execute on function public.get_public_booking_status(text, text) to anon, authenticated;
grant execute on function public.approve_public_booking_request(uuid) to authenticated;
grant execute on function public.reject_public_booking_request(uuid) to authenticated;
