-- MSB Security Hardening v1
-- Adición segura: tabla de control por usuario/minuto y RPC atómica.
begin;
create table if not exists public.msb_telemetry_rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  event_count integer not null default 0,
  constraint msb_telemetry_rate_limits_count_ck check (event_count between 1 and 20)
);
alter table public.msb_telemetry_rate_limits enable row level security;
revoke all on public.msb_telemetry_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.msb_telemetry_rate_limits to service_role;
create or replace function public.msb_consume_telemetry_rate_limit(
  p_user_id uuid,
  p_limit integer default 20
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_now timestamptz := date_trunc('minute', clock_timestamp());
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 20);
  v_count integer;
begin
  if p_user_id is null then return false; end if;
  insert into public.msb_telemetry_rate_limits(user_id, window_start, event_count)
  values (p_user_id, v_now, 1)
  on conflict (user_id) do update
    set window_start = excluded.window_start,
        event_count = case
          when public.msb_telemetry_rate_limits.window_start = excluded.window_start
            then public.msb_telemetry_rate_limits.event_count + 1
          else 1
        end
    where public.msb_telemetry_rate_limits.window_start <> excluded.window_start
       or public.msb_telemetry_rate_limits.event_count < v_limit
  returning event_count into v_count;
  return found and v_count <= v_limit;
end;
$$;
revoke all on function public.msb_consume_telemetry_rate_limit(uuid, integer) from public, anon, authenticated;
grant execute on function public.msb_consume_telemetry_rate_limit(uuid, integer) to service_role;
commit;
