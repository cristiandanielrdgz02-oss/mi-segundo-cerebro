begin;
alter table public.msb_telemetry_rate_limits add column if not exists tokens numeric(8,4) not null default 20;
alter table public.msb_telemetry_rate_limits add column if not exists updated_at timestamptz not null default now();
alter table public.msb_telemetry_rate_limits drop constraint if exists msb_telemetry_rate_limits_tokens_ck;
alter table public.msb_telemetry_rate_limits add constraint msb_telemetry_rate_limits_tokens_ck check (tokens >= 0 and tokens <= 20);
create or replace function public.msb_consume_telemetry_rate_limit(p_user_id uuid,p_limit integer default 20)
returns boolean language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_now timestamptz := clock_timestamp();
  v_capacity numeric := least(greatest(coalesce(p_limit,20),1),20)::numeric;
  v_tokens numeric;
begin
  if p_user_id is null then return false; end if;
  insert into public.msb_telemetry_rate_limits(user_id,window_start,event_count,tokens,updated_at)
  values (p_user_id,v_now,1,v_capacity-1,v_now)
  on conflict (user_id) do update
    set window_start = excluded.window_start,
        tokens = least(v_capacity, public.msb_telemetry_rate_limits.tokens +
          greatest(extract(epoch from (excluded.updated_at - public.msb_telemetry_rate_limits.updated_at)),0) * (v_capacity / 60.0)) - 1,
        updated_at = excluded.updated_at
    where least(v_capacity, public.msb_telemetry_rate_limits.tokens +
          greatest(extract(epoch from (excluded.updated_at - public.msb_telemetry_rate_limits.updated_at)),0) * (v_capacity / 60.0)) >= 1
  returning tokens into v_tokens;
  return found;
end;
$$;
revoke all on function public.msb_consume_telemetry_rate_limit(uuid,integer) from public,anon,authenticated;
grant execute on function public.msb_consume_telemetry_rate_limit(uuid,integer) to service_role;
commit;
