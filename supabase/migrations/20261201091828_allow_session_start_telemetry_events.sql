ALTER TABLE public.msb_telemetry_events DROP CONSTRAINT IF EXISTS msb_telemetry_events_event_type_check;
ALTER TABLE public.msb_telemetry_events ADD CONSTRAINT msb_telemetry_events_event_type_check CHECK (event_type = ANY (ARRAY['session_start'::text, 'js_error'::text, 'unhandled_rejection'::text, 'api_error'::text, 'sync_error'::text, 'performance'::text]));
