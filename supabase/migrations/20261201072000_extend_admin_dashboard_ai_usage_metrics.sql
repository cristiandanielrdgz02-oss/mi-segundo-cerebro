-- Extiende el panel administrativo con métricas reales de uso de IA por proveedor y modelo.
-- No estima importes: solo cuenta solicitudes registradas en msb_ai_usage_events.

CREATE OR REPLACE FUNCTION public.msb_admin_dashboard_metrics(p_since timestamptz)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  WITH bounds AS (
    SELECT COALESCE(p_since, now() - interval '30 days') AS since_at
  ),
  metrics AS (
    SELECT
      (SELECT count(*)::integer FROM auth.users) AS registered_users,
      (SELECT count(DISTINCT e.user_id)::integer
         FROM public.msb_telemetry_events e, bounds b
        WHERE e.created_at >= b.since_at
          AND e.event_type = 'session_start'
          AND e.user_id IS NOT NULL) AS active_users_30d,
      (SELECT count(*)::integer
         FROM public.msb_telemetry_events e, bounds b
        WHERE e.created_at >= b.since_at
          AND (e.severity IN ('error','critical')
               OR e.event_type IN ('js_error','unhandled_rejection','api_error','sync_error'))) AS errors_30d,
      (SELECT count(*)::integer
         FROM public.msb_telemetry_events e, bounds b
        WHERE e.created_at >= b.since_at
          AND e.severity = 'critical') AS critical_events_30d,
      (SELECT count(*)::integer
         FROM public.msb_ai_usage_events u, bounds b
        WHERE u.created_at >= b.since_at) AS ai_requests_30d,
      (SELECT count(*)::integer
         FROM public.msb_ai_usage_events u, bounds b
        WHERE u.created_at >= b.since_at AND u.status = 'completed') AS ai_completed_30d,
      (SELECT count(*)::integer
         FROM public.msb_ai_usage_events u, bounds b
        WHERE u.created_at >= b.since_at AND u.status = 'failed') AS ai_failed_30d,
      (SELECT count(*)::integer
         FROM public.msb_ai_usage_events u, bounds b
        WHERE u.created_at >= b.since_at
          AND COALESCE(u.status, '') NOT IN ('completed','failed')) AS ai_pending_30d
  ),
  provider_usage AS (
    SELECT COALESCE(u.provider, 'sin registrar') AS provider, count(*)::integer AS requests
      FROM public.msb_ai_usage_events u, bounds b
     WHERE u.created_at >= b.since_at
     GROUP BY COALESCE(u.provider, 'sin registrar')
  ),
  model_usage AS (
    SELECT COALESCE(u.model, 'sin registrar') AS model, count(*)::integer AS requests
      FROM public.msb_ai_usage_events u, bounds b
     WHERE u.created_at >= b.since_at
     GROUP BY COALESCE(u.model, 'sin registrar')
  ),
  recent AS (
    SELECT COALESCE(
      jsonb_agg(jsonb_build_object(
        'event_type', q.event_type,
        'severity', q.severity,
        'module', q.module,
        'route', q.route,
        'http_status', q.http_status,
        'created_at', q.created_at
      ) ORDER BY q.created_at DESC), '[]'::jsonb
    ) AS recent_events
    FROM (
      SELECT e.event_type, e.severity, e.module, e.route, e.http_status, e.created_at
        FROM public.msb_telemetry_events e, bounds b
       WHERE e.created_at >= b.since_at
       ORDER BY e.created_at DESC
       LIMIT 20
    ) q
  )
  SELECT jsonb_build_object(
    'metrics', to_jsonb(metrics),
    'ai_by_provider', COALESCE((SELECT jsonb_agg(jsonb_build_object('provider', provider, 'requests', requests) ORDER BY provider) FROM provider_usage), '[]'::jsonb),
    'ai_by_model', COALESCE((SELECT jsonb_agg(jsonb_build_object('model', model, 'requests', requests) ORDER BY model) FROM model_usage), '[]'::jsonb),
    'recent_events', recent.recent_events
  )
  FROM metrics CROSS JOIN recent;
$function$;

REVOKE ALL ON FUNCTION public.msb_admin_dashboard_metrics(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.msb_admin_dashboard_metrics(timestamptz) TO service_role;
