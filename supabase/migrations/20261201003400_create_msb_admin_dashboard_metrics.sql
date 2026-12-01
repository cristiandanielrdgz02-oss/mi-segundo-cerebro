-- MSB 7.0 Admin dashboard aggregate
-- Returns only aggregate counts and minimized technical incident metadata.
-- Only the Cloudflare Worker service_role may execute this function.

create or replace function public.msb_admin_dashboard_metrics(p_since timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  with bounds as (
    select coalesce(p_since, now() - interval '30 days') as since_at
  ),
  metrics as (
    select
      (select count(*)::integer from auth.users) as registered_users,
      (select count(distinct e.user_id)::integer
         from public.msb_telemetry_events e, bounds b
        where e.created_at >= b.since_at
          and e.event_type = 'session_start'
          and e.user_id is not null) as active_users_30d,
      (select count(*)::integer
         from public.msb_telemetry_events e, bounds b
        where e.created_at >= b.since_at
          and (e.severity in ('error','critical')
               or e.event_type in ('js_error','unhandled_rejection','api_error','sync_error'))) as errors_30d,
      (select count(*)::integer
         from public.msb_telemetry_events e, bounds b
        where e.created_at >= b.since_at
          and e.severity = 'critical') as critical_events_30d
  ),
  recent as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'event_type', q.event_type,
          'severity', q.severity,
          'module', q.module,
          'route', q.route,
          'http_status', q.http_status,
          'created_at', q.created_at
        ) order by q.created_at desc
      ), '[]'::jsonb
    ) as recent_events
    from (
      select e.event_type, e.severity, e.module, e.route, e.http_status, e.created_at
        from public.msb_telemetry_events e, bounds b
       where e.created_at >= b.since_at
       order by e.created_at desc
       limit 20
    ) q
  )
  select jsonb_build_object(
    'metrics', to_jsonb(metrics),
    'recent_events', recent.recent_events
  )
  from metrics cross join recent;
$function$;

revoke all on function public.msb_admin_dashboard_metrics(timestamptz) from public;
revoke all on function public.msb_admin_dashboard_metrics(timestamptz) from anon;
revoke all on function public.msb_admin_dashboard_metrics(timestamptz) from authenticated;
grant execute on function public.msb_admin_dashboard_metrics(timestamptz) to service_role;

comment on function public.msb_admin_dashboard_metrics(timestamptz)
is 'Returns privacy-minimized MSB admin dashboard metrics and recent technical event metadata; executable only by service_role.';
