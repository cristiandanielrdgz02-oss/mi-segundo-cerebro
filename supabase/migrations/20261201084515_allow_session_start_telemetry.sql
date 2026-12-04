alter table public.msb_telemetry_events drop constraint if exists msb_telemetry_events_event_type_check;
alter table public.msb_telemetry_events add constraint msb_telemetry_events_event_type_check check (event_type = any (array['session_start','js_error','unhandled_rejection','api_error','sync_error','performance']::text[]));
