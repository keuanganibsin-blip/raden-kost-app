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
  v_role := public.current_staff_role();
  if v_role not in ('owner', 'admin', 'receptionist') then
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
revoke all on function public.staff_set_room_status(uuid, text, text) from public;
grant execute on function public.staff_set_room_status(uuid, text, text) to authenticated;