create or replace function public.msb_reserve_ai_usage(p_action text default 'analysis')
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user uuid := auth.uid();
  v_plan text;
  v_limit integer;
  v_used integer;
  v_month_start timestamptz :=
    date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';
  v_event uuid;
  v_admin_role text;
  v_unlimited boolean := false;
begin
  if v_user is null then
    raise exception 'Autenticación requerida.'
      using errcode = '28000';
  end if;

  if p_action <> 'analysis' then
    raise exception 'Acción de consumo no admitida.'
      using errcode = '22023';
  end if;

  select a.role::text
    into v_admin_role
    from public.msb_admins a
    where a.user_id = v_user
      and a.role::text in ('owner', 'admin')
    limit 1;

  v_unlimited := v_admin_role is not null;

  insert into public.msb_user_entitlements (user_id)
  values (v_user)
  on conflict (user_id) do nothing;

  select plan, monthly_analysis_limit
    into v_plan, v_limit
    from public.msb_user_entitlements
    where user_id = v_user
    for update;

  select count(*)::integer
    into v_used
    from public.msb_ai_usage_events
    where user_id = v_user
      and action = p_action
      and created_at >= v_month_start
      and (
        status = 'completed'
        or (
          status = 'reserved'
          and created_at >= now() - interval '15 minutes'
        )
      );

  if v_unlimited then
    v_plan := v_admin_role;
    v_limit := 2147483647;
  elsif v_used >= v_limit then
    return jsonb_build_object(
      'allowed', false,
      'unlimited', false,
      'plan', v_plan,
      'used', v_used,
      'limit', v_limit,
      'remaining', 0
    );
  end if;

  insert into public.msb_ai_usage_events (
    user_id, action, status
  )
  values (v_user, p_action, 'reserved')
  returning id into v_event;

  return jsonb_build_object(
    'allowed', true,
    'unlimited', v_unlimited,
    'usage_id', v_event,
    'plan', v_plan,
    'used', v_used + 1,
    'limit', v_limit,
    'remaining', case
      when v_unlimited then 2147483647
      else greatest(v_limit - v_used - 1, 0)
    end
  );
end;
$function$;
