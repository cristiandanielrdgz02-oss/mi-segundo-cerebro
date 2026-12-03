-- MSB catalog-derived schema snapshot, captured 2026-12-03 (read-only production inspection).
-- REVIEW ONLY: do not run against production. Intended for a clean Supabase-compatible disposable target.
-- No user data, secrets, API keys, tokens, or storage objects are included.
-- Prerequisites: Supabase Auth/Storage schemas and roles, public schema, PostgreSQL 17, extensions.
BEGIN;
SET LOCAL search_path = public, auth, storage, extensions, pg_catalog;
-- Public schema usage
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
-- 17 MSB public tables
CREATE TABLE public.attachments (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  task_id uuid,
  file_name text NOT NULL,
  storage_path text,
  mime_type text,
  created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.class_schedule (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  subject_id uuid,
  weekday integer,
  start_time time without time zone,
  end_time time without time zone,
  location text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  client_uid uuid,
  session_type text NOT NULL DEFAULT 'Por confirmar'::text);
CREATE TABLE public.msb_admins (user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'owner'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.msb_ai_usage_events (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  action text NOT NULL,
  status text NOT NULL DEFAULT 'reserved'::text,
  provider text,
  model text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  finished_at timestamp with time zone);
CREATE TABLE public.msb_files (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_uid uuid NOT NULL,
  file_name text NOT NULL,
  storage_path text NOT NULL,
  mime_type text,
  size_bytes bigint NOT NULL DEFAULT 0,
  destination text NOT NULL DEFAULT 'library'::text,
  title text,
  subject text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.msb_quizzes (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_uid uuid NOT NULL,
  title text NOT NULL,
  subject text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.msb_telemetry_events (id bigint NOT NULL,
  user_id uuid,
  event_type text NOT NULL,
  module text NOT NULL DEFAULT 'app'::text,
  severity text NOT NULL DEFAULT 'error'::text,
  app_version text NOT NULL DEFAULT '7.0-preview'::text,
  route text NOT NULL DEFAULT '/'::text,
  http_status integer,
  duration_ms integer,
  created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.msb_telemetry_rate_limits (user_id uuid NOT NULL,
  window_start timestamp with time zone NOT NULL,
  event_count integer NOT NULL DEFAULT 0,
  tokens numeric(8,4) NOT NULL DEFAULT 20,
  updated_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.msb_user_entitlements (user_id uuid NOT NULL,
  plan text NOT NULL DEFAULT 'free'::text,
  monthly_analysis_limit integer NOT NULL DEFAULT 10,
  updated_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.msb_user_state (user_id uuid NOT NULL,
  state jsonb NOT NULL DEFAULT '{"topics": [], "classes": [], "schema_version": 1, "voiceTranscripts": []}'::jsonb,
  updated_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.msb_voice_transcripts (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_uid uuid NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.profiles (id uuid NOT NULL,
  display_name text,
  created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.study_sessions (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  topic_id uuid,
  duration_minutes integer NOT NULL DEFAULT 0,
  score numeric,
  notes text,
  studied_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.study_topics (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  subject_id uuid,
  title text NOT NULL,
  notes text,
  progress integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  client_uid uuid);
CREATE TABLE public.subjects (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  color text,
  created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.tasks (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  subject_id uuid,
  title text NOT NULL,
  description text,
  task_type text NOT NULL DEFAULT 'tarea'::text,
  due_at timestamp with time zone,
  status text NOT NULL DEFAULT 'pendiente'::text,
  source text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  client_uid uuid);
CREATE TABLE public.voice_recordings (id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  file_path text NOT NULL,
  file_name text NOT NULL,
  recording_mode text,
  duration_seconds integer DEFAULT 0,
  markers jsonb DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now());
-- 70 constraints; unique/primary keys are created before dependent foreign keys
ALTER TABLE public.attachments ADD CONSTRAINT attachments_pkey PRIMARY KEY (id);
ALTER TABLE public.class_schedule ADD CONSTRAINT class_schedule_pkey PRIMARY KEY (id);
ALTER TABLE public.msb_admins ADD CONSTRAINT msb_admins_pkey PRIMARY KEY (user_id);
ALTER TABLE public.msb_ai_usage_events ADD CONSTRAINT msb_ai_usage_events_pkey PRIMARY KEY (id);
ALTER TABLE public.msb_files ADD CONSTRAINT msb_files_pkey PRIMARY KEY (id);
ALTER TABLE public.msb_quizzes ADD CONSTRAINT msb_quizzes_pkey PRIMARY KEY (id);
ALTER TABLE public.msb_telemetry_events ADD CONSTRAINT msb_telemetry_events_pkey PRIMARY KEY (id);
ALTER TABLE public.msb_telemetry_rate_limits ADD CONSTRAINT msb_telemetry_rate_limits_pkey PRIMARY KEY (user_id);
ALTER TABLE public.msb_user_entitlements ADD CONSTRAINT msb_user_entitlements_pkey PRIMARY KEY (user_id);
ALTER TABLE public.msb_user_state ADD CONSTRAINT msb_user_state_pkey PRIMARY KEY (user_id);
ALTER TABLE public.msb_voice_transcripts ADD CONSTRAINT msb_voice_transcripts_pkey PRIMARY KEY (id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE public.study_sessions ADD CONSTRAINT study_sessions_pkey PRIMARY KEY (id);
ALTER TABLE public.study_topics ADD CONSTRAINT study_topics_pkey PRIMARY KEY (id);
ALTER TABLE public.subjects ADD CONSTRAINT subjects_pkey PRIMARY KEY (id);
ALTER TABLE public.tasks ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);
ALTER TABLE public.voice_recordings ADD CONSTRAINT voice_recordings_pkey PRIMARY KEY (id);
ALTER TABLE public.msb_files ADD CONSTRAINT msb_files_user_client_uid_uq UNIQUE (user_id, client_uid);
ALTER TABLE public.msb_files ADD CONSTRAINT msb_files_user_id_id_uq UNIQUE (user_id, id);
ALTER TABLE public.msb_quizzes ADD CONSTRAINT msb_quizzes_user_client_uid_uq UNIQUE (user_id, client_uid);
ALTER TABLE public.msb_quizzes ADD CONSTRAINT msb_quizzes_user_id_id_uq UNIQUE (user_id, id);
ALTER TABLE public.msb_voice_transcripts ADD CONSTRAINT msb_voice_transcripts_user_client_uid_uq UNIQUE (user_id, client_uid);
ALTER TABLE public.msb_voice_transcripts ADD CONSTRAINT msb_voice_transcripts_user_id_id_uq UNIQUE (user_id, id);
ALTER TABLE public.class_schedule ADD CONSTRAINT class_schedule_check CHECK (end_time > start_time);
ALTER TABLE public.class_schedule ADD CONSTRAINT class_schedule_session_type_ck CHECK (session_type = ANY (ARRAY['Por confirmar'::text, 'Presencial'::text, 'Virtual'::text, 'Laboratorio'::text]));
ALTER TABLE public.class_schedule ADD CONSTRAINT class_schedule_time_order_ck CHECK (start_time IS NULL OR end_time > start_time);
ALTER TABLE public.class_schedule ADD CONSTRAINT class_schedule_weekday_check CHECK (weekday >= 0 AND weekday <= 6);
ALTER TABLE public.class_schedule ADD CONSTRAINT class_schedule_weekday_range_ck CHECK (weekday >= 0 AND weekday <= 6);
ALTER TABLE public.msb_admins ADD CONSTRAINT msb_admins_role_check CHECK (role = ANY (ARRAY['owner'::text, 'admin'::text]));
ALTER TABLE public.msb_ai_usage_events ADD CONSTRAINT msb_ai_usage_events_action_check CHECK (action = 'analysis'::text);
ALTER TABLE public.msb_ai_usage_events ADD CONSTRAINT msb_ai_usage_events_status_check CHECK (status = ANY (ARRAY['reserved'::text, 'completed'::text, 'failed'::text]));
ALTER TABLE public.msb_files ADD CONSTRAINT msb_files_destination_check CHECK (destination = ANY (ARRAY['library'::text, 'tasks'::text, 'study'::text, 'agenda'::text, 'other'::text]));
ALTER TABLE public.msb_files ADD CONSTRAINT msb_files_owner_path_ck CHECK (storage_path ~~ (user_id::text || '/%'::text));
ALTER TABLE public.msb_files ADD CONSTRAINT msb_files_size_bytes_check CHECK (size_bytes >= 0);
ALTER TABLE public.msb_telemetry_events ADD CONSTRAINT msb_telemetry_events_event_type_check CHECK (event_type = ANY (ARRAY['session_start'::text, 'js_error'::text, 'unhandled_rejection'::text, 'api_error'::text, 'sync_error'::text, 'performance'::text]));
ALTER TABLE public.msb_telemetry_events ADD CONSTRAINT msb_telemetry_events_severity_check CHECK (severity = ANY (ARRAY['info'::text, 'warning'::text, 'error'::text, 'critical'::text]));
ALTER TABLE public.msb_telemetry_rate_limits ADD CONSTRAINT msb_telemetry_rate_limits_count_ck CHECK (event_count >= 1 AND event_count <= 20);
ALTER TABLE public.msb_telemetry_rate_limits ADD CONSTRAINT msb_telemetry_rate_limits_tokens_ck CHECK (tokens >= 0::numeric AND tokens <= 20::numeric);
ALTER TABLE public.msb_user_entitlements ADD CONSTRAINT msb_entitlements_plan_limit_ck CHECK (plan = 'free'::text AND monthly_analysis_limit = 10 OR plan = 'premium'::text AND monthly_analysis_limit = 100);
ALTER TABLE public.msb_user_entitlements ADD CONSTRAINT msb_user_entitlements_monthly_analysis_limit_check CHECK (monthly_analysis_limit > 0);
ALTER TABLE public.msb_user_entitlements ADD CONSTRAINT msb_user_entitlements_plan_check CHECK (plan = ANY (ARRAY['free'::text, 'premium'::text]));
ALTER TABLE public.study_topics ADD CONSTRAINT study_topics_progress_check CHECK (progress >= 0 AND progress <= 100);
ALTER TABLE public.voice_recordings ADD CONSTRAINT voice_recordings_owner_path_ck CHECK (split_part(file_path, '/'::text, 1) = user_id::text);
ALTER TABLE public.attachments ADD CONSTRAINT attachments_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
ALTER TABLE public.attachments ADD CONSTRAINT attachments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.class_schedule ADD CONSTRAINT class_schedule_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL;
ALTER TABLE public.class_schedule ADD CONSTRAINT class_schedule_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.msb_admins ADD CONSTRAINT msb_admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.msb_ai_usage_events ADD CONSTRAINT msb_ai_usage_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.msb_files ADD CONSTRAINT msb_files_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.msb_quizzes ADD CONSTRAINT msb_quizzes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.msb_telemetry_events ADD CONSTRAINT msb_telemetry_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.msb_telemetry_rate_limits ADD CONSTRAINT msb_telemetry_rate_limits_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.msb_user_entitlements ADD CONSTRAINT msb_user_entitlements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.msb_user_state ADD CONSTRAINT msb_user_state_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.msb_voice_transcripts ADD CONSTRAINT msb_voice_transcripts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.study_sessions ADD CONSTRAINT study_sessions_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES study_topics(id) ON DELETE SET NULL;
ALTER TABLE public.study_sessions ADD CONSTRAINT study_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.study_topics ADD CONSTRAINT study_topics_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL;
ALTER TABLE public.study_topics ADD CONSTRAINT study_topics_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.subjects ADD CONSTRAINT subjects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.tasks ADD CONSTRAINT tasks_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL;
ALTER TABLE public.tasks ADD CONSTRAINT tasks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.voice_recordings ADD CONSTRAINT voice_recordings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
-- 27 non-constraint indexes
CREATE INDEX attachments_task_id_idx ON public.attachments USING btree (task_id);
CREATE UNIQUE INDEX attachments_user_task_path_uq ON public.attachments USING btree (user_id, task_id, storage_path);
CREATE INDEX class_schedule_subject_id_idx ON public.class_schedule USING btree (subject_id);
CREATE UNIQUE INDEX class_schedule_user_client_uid_uq ON public.class_schedule USING btree (user_id, client_uid);
CREATE INDEX class_schedule_user_subject_idx ON public.class_schedule USING btree (user_id, subject_id);
CREATE INDEX class_schedule_user_weekday_start_idx ON public.class_schedule USING btree (user_id, weekday, start_time);
CREATE INDEX msb_ai_usage_user_month_idx ON public.msb_ai_usage_events USING btree (user_id, action, created_at DESC);
CREATE INDEX msb_files_user_created_idx ON public.msb_files USING btree (user_id, created_at DESC);
CREATE INDEX msb_quizzes_user_updated_idx ON public.msb_quizzes USING btree (user_id, updated_at DESC);
CREATE INDEX msb_telemetry_created_idx ON public.msb_telemetry_events USING btree (created_at DESC);
CREATE INDEX msb_telemetry_type_idx ON public.msb_telemetry_events USING btree (event_type, created_at DESC);
CREATE INDEX msb_telemetry_user_idx ON public.msb_telemetry_events USING btree (user_id, created_at DESC);
CREATE INDEX msb_voice_transcripts_user_created_idx ON public.msb_voice_transcripts USING btree (user_id, created_at DESC);
CREATE INDEX study_sessions_topic_id_idx ON public.study_sessions USING btree (topic_id);
CREATE INDEX study_sessions_user_id_idx ON public.study_sessions USING btree (user_id);
CREATE INDEX study_sessions_user_topic_idx ON public.study_sessions USING btree (user_id, topic_id);
CREATE INDEX study_topics_subject_id_idx ON public.study_topics USING btree (subject_id);
CREATE UNIQUE INDEX study_topics_user_client_uid_uq ON public.study_topics USING btree (user_id, client_uid);
CREATE UNIQUE INDEX study_topics_user_id_id_uq ON public.study_topics USING btree (user_id, id);
CREATE INDEX study_topics_user_subject_idx ON public.study_topics USING btree (user_id, subject_id);
CREATE UNIQUE INDEX subjects_user_id_id_uq ON public.subjects USING btree (user_id, id);
CREATE UNIQUE INDEX subjects_user_normalized_name_uq ON public.subjects USING btree (user_id, lower(btrim(name)));
CREATE INDEX tasks_subject_id_idx ON public.tasks USING btree (subject_id);
CREATE UNIQUE INDEX tasks_user_client_uid_uidx ON public.tasks USING btree (user_id, client_uid);
CREATE UNIQUE INDEX tasks_user_id_id_uq ON public.tasks USING btree (user_id, id);
CREATE INDEX tasks_user_subject_idx ON public.tasks USING btree (user_id, subject_id);
CREATE INDEX voice_recordings_user_id_idx ON public.voice_recordings USING btree (user_id);
-- Composite ownership foreign keys follow creation of their referenced unique indexes.
ALTER TABLE public.attachments ADD CONSTRAINT attachments_user_task_owner_fk FOREIGN KEY (user_id, task_id) REFERENCES tasks(user_id, id) ON DELETE CASCADE;
ALTER TABLE public.class_schedule ADD CONSTRAINT class_schedule_user_subject_owner_fk FOREIGN KEY (user_id, subject_id) REFERENCES subjects(user_id, id) ON DELETE SET NULL (subject_id);
ALTER TABLE public.study_sessions ADD CONSTRAINT study_sessions_user_topic_owner_fk FOREIGN KEY (user_id, topic_id) REFERENCES study_topics(user_id, id) ON DELETE SET NULL (topic_id);
ALTER TABLE public.study_topics ADD CONSTRAINT study_topics_user_subject_owner_fk FOREIGN KEY (user_id, subject_id) REFERENCES subjects(user_id, id) ON DELETE SET NULL (subject_id);
ALTER TABLE public.tasks ADD CONSTRAINT tasks_user_subject_owner_fk FOREIGN KEY (user_id, subject_id) REFERENCES subjects(user_id, id) ON DELETE SET NULL (subject_id);
-- Enable RLS on all 17 tables
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msb_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msb_ai_usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msb_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msb_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msb_telemetry_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msb_telemetry_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msb_user_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msb_user_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msb_voice_transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voice_recordings ENABLE ROW LEVEL SECURITY;
-- 21 public policies
CREATE POLICY user_owns_rows ON public.attachments AS permissive FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY user_owns_rows ON public.class_schedule AS permissive FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY msb_admins_select_self ON public.msb_admins AS permissive FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY msb_ai_usage_read_own ON public.msb_ai_usage_events AS permissive FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY msb_files_owner_all ON public.msb_files AS permissive FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY msb_quizzes_owner_all ON public.msb_quizzes AS permissive FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY msb_entitlements_read_own ON public.msb_user_entitlements AS permissive FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "Users can insert own MSB state" ON public.msb_user_state AS permissive FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "Users can read own MSB state" ON public.msb_user_state AS permissive FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "Users can update own MSB state" ON public.msb_user_state AS permissive FOR UPDATE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY msb_voice_transcripts_owner_all ON public.msb_voice_transcripts AS permissive FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY profile_insert_own ON public.profiles AS permissive FOR INSERT TO authenticated WITH CHECK ((id = ( SELECT auth.uid() AS uid)));
CREATE POLICY profile_select_own ON public.profiles AS permissive FOR SELECT TO authenticated USING ((id = ( SELECT auth.uid() AS uid)));
CREATE POLICY profile_update_own ON public.profiles AS permissive FOR UPDATE TO authenticated USING ((id = ( SELECT auth.uid() AS uid))) WITH CHECK ((id = ( SELECT auth.uid() AS uid)));
CREATE POLICY user_owns_rows ON public.study_sessions AS permissive FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY user_owns_rows ON public.study_topics AS permissive FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY user_owns_rows ON public.subjects AS permissive FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY user_owns_rows ON public.tasks AS permissive FOR ALL TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY voice_delete_own ON public.voice_recordings AS permissive FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY voice_insert_own ON public.voice_recordings AS permissive FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY voice_select_own ON public.voice_recordings AS permissive FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
-- Seven public functions, including the project Auth hook and trigger helpers
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.msb_admin_dashboard_metrics(p_since timestamp with time zone)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  WITH bounds AS (
    SELECT COALESCE(p_since, now() - interval '30 days') AS since_at
  ),
  metrics AS (
    SELECT
      (SELECT count(*)::integer FROM auth.users) AS registered_users,
      (SELECT count(*)::integer FROM auth.users u, bounds b WHERE u.last_sign_in_at >= b.since_at) AS active_users_30d,
      (SELECT count(*)::integer FROM public.msb_telemetry_events e, bounds b
        WHERE e.created_at >= b.since_at
          AND (e.severity IN ('error','critical') OR e.event_type IN ('js_error','unhandled_rejection','api_error','sync_error'))) AS errors_30d,
      (SELECT count(*)::integer FROM public.msb_telemetry_events e, bounds b
        WHERE e.created_at >= b.since_at AND e.severity = 'critical') AS critical_events_30d,
      (SELECT count(*)::integer FROM public.msb_ai_usage_events u, bounds b WHERE u.created_at >= b.since_at) AS ai_requests_30d,
      (SELECT count(*)::integer FROM public.msb_ai_usage_events u, bounds b WHERE u.created_at >= b.since_at AND u.status = 'completed') AS ai_completed_30d,
      (SELECT count(*)::integer FROM public.msb_ai_usage_events u, bounds b WHERE u.created_at >= b.since_at AND u.status = 'failed') AS ai_failed_30d,
      (SELECT count(*)::integer FROM public.msb_ai_usage_events u, bounds b
        WHERE u.created_at >= b.since_at AND COALESCE(u.status, '') NOT IN ('completed','failed')) AS ai_pending_30d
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
         AND (e.severity IN ('warning','error','critical')
              OR e.event_type IN ('js_error','unhandled_rejection','api_error','sync_error'))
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

CREATE OR REPLACE FUNCTION public.msb_consume_telemetry_rate_limit(p_user_id uuid, p_limit integer DEFAULT 20)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.msb_finish_ai_usage(p_usage_id uuid, p_status text, p_provider text DEFAULT NULL::text, p_model text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Autenticación requerida.'
      using errcode = '28000';
  end if;

  if p_status not in ('completed','failed') then
    raise exception 'Estado de consumo no válido.'
      using errcode = '22023';
  end if;

  update public.msb_ai_usage_events
     set status = p_status,
         provider = left(coalesce(p_provider,''), 80),
         model = left(coalesce(p_model,''), 120),
         finished_at = now()
   where id = p_usage_id
     and user_id = auth.uid()
     and status = 'reserved';

  if not found then
    raise exception 'No se encontró la reserva de consumo.'
      using errcode = 'P0002';
  end if;

  return jsonb_build_object('ok', true);
end;
$function$;

CREATE OR REPLACE FUNCTION public.msb_reserve_ai_usage(p_action text DEFAULT 'analysis'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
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

CREATE OR REPLACE FUNCTION public.msb_set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

-- Three public table triggers
CREATE TRIGGER msb_files_updated_at BEFORE UPDATE ON msb_files FOR EACH ROW EXECUTE FUNCTION msb_set_updated_at();
CREATE TRIGGER msb_quizzes_updated_at BEFORE UPDATE ON msb_quizzes FOR EACH ROW EXECUTE FUNCTION msb_set_updated_at();
CREATE TRIGGER msb_voice_transcripts_updated_at BEFORE UPDATE ON msb_voice_transcripts FOR EACH ROW EXECUTE FUNCTION msb_set_updated_at();
-- Project-specific Auth users trigger
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
-- MSB-owned event trigger: enforce RLS for newly created public tables
CREATE EVENT TRIGGER ensure_rls ON ddl_command_end WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO') EXECUTE FUNCTION public.rls_auto_enable();
-- Table ACLs as observed; note that broad anon grants exist on some tables and are still constrained by RLS
GRANT DELETE ON TABLE public."attachments" TO "anon";
GRANT DELETE ON TABLE public."attachments" TO "authenticated";
GRANT DELETE ON TABLE public."attachments" TO "service_role";
GRANT DELETE ON TABLE public."class_schedule" TO "anon";
GRANT DELETE ON TABLE public."class_schedule" TO "authenticated";
GRANT DELETE ON TABLE public."class_schedule" TO "service_role";
GRANT DELETE ON TABLE public."msb_admins" TO "authenticated";
GRANT DELETE ON TABLE public."msb_admins" TO "service_role";
GRANT DELETE ON TABLE public."msb_ai_usage_events" TO "service_role";
GRANT DELETE ON TABLE public."msb_files" TO "authenticated";
GRANT DELETE ON TABLE public."msb_files" TO "service_role";
GRANT DELETE ON TABLE public."msb_quizzes" TO "authenticated";
GRANT DELETE ON TABLE public."msb_quizzes" TO "service_role";
GRANT DELETE ON TABLE public."msb_telemetry_events" TO "service_role";
GRANT DELETE ON TABLE public."msb_telemetry_rate_limits" TO "service_role";
GRANT DELETE ON TABLE public."msb_user_entitlements" TO "service_role";
GRANT DELETE ON TABLE public."msb_user_state" TO "anon";
GRANT DELETE ON TABLE public."msb_user_state" TO "authenticated";
GRANT DELETE ON TABLE public."msb_user_state" TO "service_role";
GRANT DELETE ON TABLE public."msb_voice_transcripts" TO "authenticated";
GRANT DELETE ON TABLE public."msb_voice_transcripts" TO "service_role";
GRANT DELETE ON TABLE public."profiles" TO "anon";
GRANT DELETE ON TABLE public."profiles" TO "authenticated";
GRANT DELETE ON TABLE public."profiles" TO "service_role";
GRANT DELETE ON TABLE public."study_sessions" TO "anon";
GRANT DELETE ON TABLE public."study_sessions" TO "authenticated";
GRANT DELETE ON TABLE public."study_sessions" TO "service_role";
GRANT DELETE ON TABLE public."study_topics" TO "anon";
GRANT DELETE ON TABLE public."study_topics" TO "authenticated";
GRANT DELETE ON TABLE public."study_topics" TO "service_role";
GRANT DELETE ON TABLE public."subjects" TO "anon";
GRANT DELETE ON TABLE public."subjects" TO "authenticated";
GRANT DELETE ON TABLE public."subjects" TO "service_role";
GRANT DELETE ON TABLE public."tasks" TO "anon";
GRANT DELETE ON TABLE public."tasks" TO "authenticated";
GRANT DELETE ON TABLE public."tasks" TO "service_role";
GRANT DELETE ON TABLE public."voice_recordings" TO "anon";
GRANT DELETE ON TABLE public."voice_recordings" TO "authenticated";
GRANT DELETE ON TABLE public."voice_recordings" TO "service_role";
GRANT INSERT ON TABLE public."attachments" TO "anon";
GRANT INSERT ON TABLE public."attachments" TO "authenticated";
GRANT INSERT ON TABLE public."attachments" TO "service_role";
GRANT INSERT ON TABLE public."class_schedule" TO "anon";
GRANT INSERT ON TABLE public."class_schedule" TO "authenticated";
GRANT INSERT ON TABLE public."class_schedule" TO "service_role";
GRANT INSERT ON TABLE public."msb_admins" TO "authenticated";
GRANT INSERT ON TABLE public."msb_admins" TO "service_role";
GRANT INSERT ON TABLE public."msb_ai_usage_events" TO "service_role";
GRANT INSERT ON TABLE public."msb_files" TO "authenticated";
GRANT INSERT ON TABLE public."msb_files" TO "service_role";
GRANT INSERT ON TABLE public."msb_quizzes" TO "authenticated";
GRANT INSERT ON TABLE public."msb_quizzes" TO "service_role";
GRANT INSERT ON TABLE public."msb_telemetry_events" TO "service_role";
GRANT INSERT ON TABLE public."msb_telemetry_rate_limits" TO "service_role";
GRANT INSERT ON TABLE public."msb_user_entitlements" TO "service_role";
GRANT INSERT ON TABLE public."msb_user_state" TO "anon";
GRANT INSERT ON TABLE public."msb_user_state" TO "authenticated";
GRANT INSERT ON TABLE public."msb_user_state" TO "service_role";
GRANT INSERT ON TABLE public."msb_voice_transcripts" TO "authenticated";
GRANT INSERT ON TABLE public."msb_voice_transcripts" TO "service_role";
GRANT INSERT ON TABLE public."profiles" TO "anon";
GRANT INSERT ON TABLE public."profiles" TO "authenticated";
GRANT INSERT ON TABLE public."profiles" TO "service_role";
GRANT INSERT ON TABLE public."study_sessions" TO "anon";
GRANT INSERT ON TABLE public."study_sessions" TO "authenticated";
GRANT INSERT ON TABLE public."study_sessions" TO "service_role";
GRANT INSERT ON TABLE public."study_topics" TO "anon";
GRANT INSERT ON TABLE public."study_topics" TO "authenticated";
GRANT INSERT ON TABLE public."study_topics" TO "service_role";
GRANT INSERT ON TABLE public."subjects" TO "anon";
GRANT INSERT ON TABLE public."subjects" TO "authenticated";
GRANT INSERT ON TABLE public."subjects" TO "service_role";
GRANT INSERT ON TABLE public."tasks" TO "anon";
GRANT INSERT ON TABLE public."tasks" TO "authenticated";
GRANT INSERT ON TABLE public."tasks" TO "service_role";
GRANT INSERT ON TABLE public."voice_recordings" TO "anon";
GRANT INSERT ON TABLE public."voice_recordings" TO "authenticated";
GRANT INSERT ON TABLE public."voice_recordings" TO "service_role";
GRANT MAINTAIN ON TABLE public."attachments" TO "anon";
GRANT MAINTAIN ON TABLE public."attachments" TO "authenticated";
GRANT MAINTAIN ON TABLE public."attachments" TO "service_role";
GRANT MAINTAIN ON TABLE public."class_schedule" TO "anon";
GRANT MAINTAIN ON TABLE public."class_schedule" TO "authenticated";
GRANT MAINTAIN ON TABLE public."class_schedule" TO "service_role";
GRANT MAINTAIN ON TABLE public."msb_admins" TO "authenticated";
GRANT MAINTAIN ON TABLE public."msb_admins" TO "service_role";
GRANT MAINTAIN ON TABLE public."msb_ai_usage_events" TO "service_role";
GRANT MAINTAIN ON TABLE public."msb_files" TO "authenticated";
GRANT MAINTAIN ON TABLE public."msb_files" TO "service_role";
GRANT MAINTAIN ON TABLE public."msb_quizzes" TO "authenticated";
GRANT MAINTAIN ON TABLE public."msb_quizzes" TO "service_role";
GRANT MAINTAIN ON TABLE public."msb_telemetry_events" TO "service_role";
GRANT MAINTAIN ON TABLE public."msb_telemetry_rate_limits" TO "service_role";
GRANT MAINTAIN ON TABLE public."msb_user_entitlements" TO "service_role";
GRANT MAINTAIN ON TABLE public."msb_user_state" TO "anon";
GRANT MAINTAIN ON TABLE public."msb_user_state" TO "authenticated";
GRANT MAINTAIN ON TABLE public."msb_user_state" TO "service_role";
GRANT MAINTAIN ON TABLE public."msb_voice_transcripts" TO "authenticated";
GRANT MAINTAIN ON TABLE public."msb_voice_transcripts" TO "service_role";
GRANT MAINTAIN ON TABLE public."profiles" TO "anon";
GRANT MAINTAIN ON TABLE public."profiles" TO "authenticated";
GRANT MAINTAIN ON TABLE public."profiles" TO "service_role";
GRANT MAINTAIN ON TABLE public."study_sessions" TO "anon";
GRANT MAINTAIN ON TABLE public."study_sessions" TO "authenticated";
GRANT MAINTAIN ON TABLE public."study_sessions" TO "service_role";
GRANT MAINTAIN ON TABLE public."study_topics" TO "anon";
GRANT MAINTAIN ON TABLE public."study_topics" TO "authenticated";
GRANT MAINTAIN ON TABLE public."study_topics" TO "service_role";
GRANT MAINTAIN ON TABLE public."subjects" TO "anon";
GRANT MAINTAIN ON TABLE public."subjects" TO "authenticated";
GRANT MAINTAIN ON TABLE public."subjects" TO "service_role";
GRANT MAINTAIN ON TABLE public."tasks" TO "anon";
GRANT MAINTAIN ON TABLE public."tasks" TO "authenticated";
GRANT MAINTAIN ON TABLE public."tasks" TO "service_role";
GRANT MAINTAIN ON TABLE public."voice_recordings" TO "anon";
GRANT MAINTAIN ON TABLE public."voice_recordings" TO "authenticated";
GRANT MAINTAIN ON TABLE public."voice_recordings" TO "service_role";
GRANT REFERENCES ON TABLE public."attachments" TO "anon";
GRANT REFERENCES ON TABLE public."attachments" TO "authenticated";
GRANT REFERENCES ON TABLE public."attachments" TO "service_role";
GRANT REFERENCES ON TABLE public."class_schedule" TO "anon";
GRANT REFERENCES ON TABLE public."class_schedule" TO "authenticated";
GRANT REFERENCES ON TABLE public."class_schedule" TO "service_role";
GRANT REFERENCES ON TABLE public."msb_admins" TO "authenticated";
GRANT REFERENCES ON TABLE public."msb_admins" TO "service_role";
GRANT REFERENCES ON TABLE public."msb_ai_usage_events" TO "service_role";
GRANT REFERENCES ON TABLE public."msb_files" TO "authenticated";
GRANT REFERENCES ON TABLE public."msb_files" TO "service_role";
GRANT REFERENCES ON TABLE public."msb_quizzes" TO "authenticated";
GRANT REFERENCES ON TABLE public."msb_quizzes" TO "service_role";
GRANT REFERENCES ON TABLE public."msb_telemetry_events" TO "service_role";
GRANT REFERENCES ON TABLE public."msb_telemetry_rate_limits" TO "service_role";
GRANT REFERENCES ON TABLE public."msb_user_entitlements" TO "service_role";
GRANT REFERENCES ON TABLE public."msb_user_state" TO "anon";
GRANT REFERENCES ON TABLE public."msb_user_state" TO "authenticated";
GRANT REFERENCES ON TABLE public."msb_user_state" TO "service_role";
GRANT REFERENCES ON TABLE public."msb_voice_transcripts" TO "authenticated";
GRANT REFERENCES ON TABLE public."msb_voice_transcripts" TO "service_role";
GRANT REFERENCES ON TABLE public."profiles" TO "anon";
GRANT REFERENCES ON TABLE public."profiles" TO "authenticated";
GRANT REFERENCES ON TABLE public."profiles" TO "service_role";
GRANT REFERENCES ON TABLE public."study_sessions" TO "anon";
GRANT REFERENCES ON TABLE public."study_sessions" TO "authenticated";
GRANT REFERENCES ON TABLE public."study_sessions" TO "service_role";
GRANT REFERENCES ON TABLE public."study_topics" TO "anon";
GRANT REFERENCES ON TABLE public."study_topics" TO "authenticated";
GRANT REFERENCES ON TABLE public."study_topics" TO "service_role";
GRANT REFERENCES ON TABLE public."subjects" TO "anon";
GRANT REFERENCES ON TABLE public."subjects" TO "authenticated";
GRANT REFERENCES ON TABLE public."subjects" TO "service_role";
GRANT REFERENCES ON TABLE public."tasks" TO "anon";
GRANT REFERENCES ON TABLE public."tasks" TO "authenticated";
GRANT REFERENCES ON TABLE public."tasks" TO "service_role";
GRANT REFERENCES ON TABLE public."voice_recordings" TO "anon";
GRANT REFERENCES ON TABLE public."voice_recordings" TO "authenticated";
GRANT REFERENCES ON TABLE public."voice_recordings" TO "service_role";
GRANT SELECT ON TABLE public."attachments" TO "anon";
GRANT SELECT ON TABLE public."attachments" TO "authenticated";
GRANT SELECT ON TABLE public."attachments" TO "service_role";
GRANT SELECT ON TABLE public."class_schedule" TO "anon";
GRANT SELECT ON TABLE public."class_schedule" TO "authenticated";
GRANT SELECT ON TABLE public."class_schedule" TO "service_role";
GRANT SELECT ON TABLE public."msb_admins" TO "authenticated";
GRANT SELECT ON TABLE public."msb_admins" TO "service_role";
GRANT SELECT ON TABLE public."msb_ai_usage_events" TO "authenticated";
GRANT SELECT ON TABLE public."msb_ai_usage_events" TO "service_role";
GRANT SELECT ON TABLE public."msb_files" TO "authenticated";
GRANT SELECT ON TABLE public."msb_files" TO "service_role";
GRANT SELECT ON TABLE public."msb_quizzes" TO "authenticated";
GRANT SELECT ON TABLE public."msb_quizzes" TO "service_role";
GRANT SELECT ON TABLE public."msb_telemetry_events" TO "service_role";
GRANT SELECT ON TABLE public."msb_telemetry_rate_limits" TO "service_role";
GRANT SELECT ON TABLE public."msb_user_entitlements" TO "authenticated";
GRANT SELECT ON TABLE public."msb_user_entitlements" TO "service_role";
GRANT SELECT ON TABLE public."msb_user_state" TO "anon";
GRANT SELECT ON TABLE public."msb_user_state" TO "authenticated";
GRANT SELECT ON TABLE public."msb_user_state" TO "service_role";
GRANT SELECT ON TABLE public."msb_voice_transcripts" TO "authenticated";
GRANT SELECT ON TABLE public."msb_voice_transcripts" TO "service_role";
GRANT SELECT ON TABLE public."profiles" TO "anon";
GRANT SELECT ON TABLE public."profiles" TO "authenticated";
GRANT SELECT ON TABLE public."profiles" TO "service_role";
GRANT SELECT ON TABLE public."study_sessions" TO "anon";
GRANT SELECT ON TABLE public."study_sessions" TO "authenticated";
GRANT SELECT ON TABLE public."study_sessions" TO "service_role";
GRANT SELECT ON TABLE public."study_topics" TO "anon";
GRANT SELECT ON TABLE public."study_topics" TO "authenticated";
GRANT SELECT ON TABLE public."study_topics" TO "service_role";
GRANT SELECT ON TABLE public."subjects" TO "anon";
GRANT SELECT ON TABLE public."subjects" TO "authenticated";
GRANT SELECT ON TABLE public."subjects" TO "service_role";
GRANT SELECT ON TABLE public."tasks" TO "anon";
GRANT SELECT ON TABLE public."tasks" TO "authenticated";
GRANT SELECT ON TABLE public."tasks" TO "service_role";
GRANT SELECT ON TABLE public."voice_recordings" TO "anon";
GRANT SELECT ON TABLE public."voice_recordings" TO "authenticated";
GRANT SELECT ON TABLE public."voice_recordings" TO "service_role";
GRANT TRIGGER ON TABLE public."attachments" TO "anon";
GRANT TRIGGER ON TABLE public."attachments" TO "authenticated";
GRANT TRIGGER ON TABLE public."attachments" TO "service_role";
GRANT TRIGGER ON TABLE public."class_schedule" TO "anon";
GRANT TRIGGER ON TABLE public."class_schedule" TO "authenticated";
GRANT TRIGGER ON TABLE public."class_schedule" TO "service_role";
GRANT TRIGGER ON TABLE public."msb_admins" TO "authenticated";
GRANT TRIGGER ON TABLE public."msb_admins" TO "service_role";
GRANT TRIGGER ON TABLE public."msb_ai_usage_events" TO "service_role";
GRANT TRIGGER ON TABLE public."msb_files" TO "authenticated";
GRANT TRIGGER ON TABLE public."msb_files" TO "service_role";
GRANT TRIGGER ON TABLE public."msb_quizzes" TO "authenticated";
GRANT TRIGGER ON TABLE public."msb_quizzes" TO "service_role";
GRANT TRIGGER ON TABLE public."msb_telemetry_events" TO "service_role";
GRANT TRIGGER ON TABLE public."msb_telemetry_rate_limits" TO "service_role";
GRANT TRIGGER ON TABLE public."msb_user_entitlements" TO "service_role";
GRANT TRIGGER ON TABLE public."msb_user_state" TO "anon";
GRANT TRIGGER ON TABLE public."msb_user_state" TO "authenticated";
GRANT TRIGGER ON TABLE public."msb_user_state" TO "service_role";
GRANT TRIGGER ON TABLE public."msb_voice_transcripts" TO "authenticated";
GRANT TRIGGER ON TABLE public."msb_voice_transcripts" TO "service_role";
GRANT TRIGGER ON TABLE public."profiles" TO "anon";
GRANT TRIGGER ON TABLE public."profiles" TO "authenticated";
GRANT TRIGGER ON TABLE public."profiles" TO "service_role";
GRANT TRIGGER ON TABLE public."study_sessions" TO "anon";
GRANT TRIGGER ON TABLE public."study_sessions" TO "authenticated";
GRANT TRIGGER ON TABLE public."study_sessions" TO "service_role";
GRANT TRIGGER ON TABLE public."study_topics" TO "anon";
GRANT TRIGGER ON TABLE public."study_topics" TO "authenticated";
GRANT TRIGGER ON TABLE public."study_topics" TO "service_role";
GRANT TRIGGER ON TABLE public."subjects" TO "anon";
GRANT TRIGGER ON TABLE public."subjects" TO "authenticated";
GRANT TRIGGER ON TABLE public."subjects" TO "service_role";
GRANT TRIGGER ON TABLE public."tasks" TO "anon";
GRANT TRIGGER ON TABLE public."tasks" TO "authenticated";
GRANT TRIGGER ON TABLE public."tasks" TO "service_role";
GRANT TRIGGER ON TABLE public."voice_recordings" TO "anon";
GRANT TRIGGER ON TABLE public."voice_recordings" TO "authenticated";
GRANT TRIGGER ON TABLE public."voice_recordings" TO "service_role";
GRANT TRUNCATE ON TABLE public."attachments" TO "anon";
GRANT TRUNCATE ON TABLE public."attachments" TO "authenticated";
GRANT TRUNCATE ON TABLE public."attachments" TO "service_role";
GRANT TRUNCATE ON TABLE public."class_schedule" TO "anon";
GRANT TRUNCATE ON TABLE public."class_schedule" TO "authenticated";
GRANT TRUNCATE ON TABLE public."class_schedule" TO "service_role";
GRANT TRUNCATE ON TABLE public."msb_admins" TO "authenticated";
GRANT TRUNCATE ON TABLE public."msb_admins" TO "service_role";
GRANT TRUNCATE ON TABLE public."msb_ai_usage_events" TO "service_role";
GRANT TRUNCATE ON TABLE public."msb_files" TO "authenticated";
GRANT TRUNCATE ON TABLE public."msb_files" TO "service_role";
GRANT TRUNCATE ON TABLE public."msb_quizzes" TO "authenticated";
GRANT TRUNCATE ON TABLE public."msb_quizzes" TO "service_role";
GRANT TRUNCATE ON TABLE public."msb_telemetry_events" TO "service_role";
GRANT TRUNCATE ON TABLE public."msb_telemetry_rate_limits" TO "service_role";
GRANT TRUNCATE ON TABLE public."msb_user_entitlements" TO "service_role";
GRANT TRUNCATE ON TABLE public."msb_user_state" TO "anon";
GRANT TRUNCATE ON TABLE public."msb_user_state" TO "authenticated";
GRANT TRUNCATE ON TABLE public."msb_user_state" TO "service_role";
GRANT TRUNCATE ON TABLE public."msb_voice_transcripts" TO "authenticated";
GRANT TRUNCATE ON TABLE public."msb_voice_transcripts" TO "service_role";
GRANT TRUNCATE ON TABLE public."profiles" TO "anon";
GRANT TRUNCATE ON TABLE public."profiles" TO "authenticated";
GRANT TRUNCATE ON TABLE public."profiles" TO "service_role";
GRANT TRUNCATE ON TABLE public."study_sessions" TO "anon";
GRANT TRUNCATE ON TABLE public."study_sessions" TO "authenticated";
GRANT TRUNCATE ON TABLE public."study_sessions" TO "service_role";
GRANT TRUNCATE ON TABLE public."study_topics" TO "anon";
GRANT TRUNCATE ON TABLE public."study_topics" TO "authenticated";
GRANT TRUNCATE ON TABLE public."study_topics" TO "service_role";
GRANT TRUNCATE ON TABLE public."subjects" TO "anon";
GRANT TRUNCATE ON TABLE public."subjects" TO "authenticated";
GRANT TRUNCATE ON TABLE public."subjects" TO "service_role";
GRANT TRUNCATE ON TABLE public."tasks" TO "anon";
GRANT TRUNCATE ON TABLE public."tasks" TO "authenticated";
GRANT TRUNCATE ON TABLE public."tasks" TO "service_role";
GRANT TRUNCATE ON TABLE public."voice_recordings" TO "anon";
GRANT TRUNCATE ON TABLE public."voice_recordings" TO "authenticated";
GRANT TRUNCATE ON TABLE public."voice_recordings" TO "service_role";
GRANT UPDATE ON TABLE public."attachments" TO "anon";
GRANT UPDATE ON TABLE public."attachments" TO "authenticated";
GRANT UPDATE ON TABLE public."attachments" TO "service_role";
GRANT UPDATE ON TABLE public."class_schedule" TO "anon";
GRANT UPDATE ON TABLE public."class_schedule" TO "authenticated";
GRANT UPDATE ON TABLE public."class_schedule" TO "service_role";
GRANT UPDATE ON TABLE public."msb_admins" TO "authenticated";
GRANT UPDATE ON TABLE public."msb_admins" TO "service_role";
GRANT UPDATE ON TABLE public."msb_ai_usage_events" TO "service_role";
GRANT UPDATE ON TABLE public."msb_files" TO "authenticated";
GRANT UPDATE ON TABLE public."msb_files" TO "service_role";
GRANT UPDATE ON TABLE public."msb_quizzes" TO "authenticated";
GRANT UPDATE ON TABLE public."msb_quizzes" TO "service_role";
GRANT UPDATE ON TABLE public."msb_telemetry_events" TO "service_role";
GRANT UPDATE ON TABLE public."msb_telemetry_rate_limits" TO "service_role";
GRANT UPDATE ON TABLE public."msb_user_entitlements" TO "service_role";
GRANT UPDATE ON TABLE public."msb_user_state" TO "anon";
GRANT UPDATE ON TABLE public."msb_user_state" TO "authenticated";
GRANT UPDATE ON TABLE public."msb_user_state" TO "service_role";
GRANT UPDATE ON TABLE public."msb_voice_transcripts" TO "authenticated";
GRANT UPDATE ON TABLE public."msb_voice_transcripts" TO "service_role";
GRANT UPDATE ON TABLE public."profiles" TO "anon";
GRANT UPDATE ON TABLE public."profiles" TO "authenticated";
GRANT UPDATE ON TABLE public."profiles" TO "service_role";
GRANT UPDATE ON TABLE public."study_sessions" TO "anon";
GRANT UPDATE ON TABLE public."study_sessions" TO "authenticated";
GRANT UPDATE ON TABLE public."study_sessions" TO "service_role";
GRANT UPDATE ON TABLE public."study_topics" TO "anon";
GRANT UPDATE ON TABLE public."study_topics" TO "authenticated";
GRANT UPDATE ON TABLE public."study_topics" TO "service_role";
GRANT UPDATE ON TABLE public."subjects" TO "anon";
GRANT UPDATE ON TABLE public."subjects" TO "authenticated";
GRANT UPDATE ON TABLE public."subjects" TO "service_role";
GRANT UPDATE ON TABLE public."tasks" TO "anon";
GRANT UPDATE ON TABLE public."tasks" TO "authenticated";
GRANT UPDATE ON TABLE public."tasks" TO "service_role";
GRANT UPDATE ON TABLE public."voice_recordings" TO "anon";
GRANT UPDATE ON TABLE public."voice_recordings" TO "authenticated";
GRANT UPDATE ON TABLE public."voice_recordings" TO "service_role";
-- Function EXECUTE ACLs as observed
GRANT EXECUTE ON FUNCTION public."handle_new_user"() TO "service_role";
GRANT EXECUTE ON FUNCTION public."msb_admin_dashboard_metrics"(p_since timestamp with time zone) TO "service_role";
GRANT EXECUTE ON FUNCTION public."msb_consume_telemetry_rate_limit"(p_user_id uuid, p_limit integer) TO "service_role";
GRANT EXECUTE ON FUNCTION public."msb_finish_ai_usage"(p_usage_id uuid, p_status text, p_provider text, p_model text) TO "authenticated";
GRANT EXECUTE ON FUNCTION public."msb_finish_ai_usage"(p_usage_id uuid, p_status text, p_provider text, p_model text) TO "service_role";
GRANT EXECUTE ON FUNCTION public."msb_reserve_ai_usage"(p_action text) TO "authenticated";
GRANT EXECUTE ON FUNCTION public."msb_reserve_ai_usage"(p_action text) TO "service_role";
GRANT EXECUTE ON FUNCTION public."msb_set_updated_at"() TO "anon";
GRANT EXECUTE ON FUNCTION public."msb_set_updated_at"() TO "authenticated";
GRANT EXECUTE ON FUNCTION public."msb_set_updated_at"() TO "service_role";
GRANT EXECUTE ON FUNCTION public."msb_set_updated_at"() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public."rls_auto_enable"() TO "service_role";
-- PostgreSQL-owned future object default privileges observed in public schema
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT, UPDATE, USAGE ON SEQUENCES TO anon, authenticated, service_role;
-- Seven private-bucket storage.objects policies for msb-files and voice-recordings
CREATE POLICY msb_files_storage_delete_own ON storage.objects AS permissive FOR DELETE TO authenticated USING (((bucket_id = 'msb-files'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
CREATE POLICY msb_files_storage_insert_own ON storage.objects AS permissive FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'msb-files'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
CREATE POLICY msb_files_storage_select_own ON storage.objects AS permissive FOR SELECT TO authenticated USING (((bucket_id = 'msb-files'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
CREATE POLICY msb_files_storage_update_own ON storage.objects AS permissive FOR UPDATE TO authenticated USING (((bucket_id = 'msb-files'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text))) WITH CHECK (((bucket_id = 'msb-files'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
CREATE POLICY voice_storage_delete_own ON storage.objects AS permissive FOR DELETE TO authenticated USING (((bucket_id = 'voice-recordings'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
CREATE POLICY voice_storage_insert_own ON storage.objects AS permissive FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'voice-recordings'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
CREATE POLICY voice_storage_select_own ON storage.objects AS permissive FOR SELECT TO authenticated USING (((bucket_id = 'voice-recordings'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
COMMIT;
-- MANUAL: create private bucket msb-files with 25 MiB limit before applying Storage policies.
-- MANUAL: install/verify extensions: pg_stat_statements 1.11, pgcrypto 1.3, uuid-ossp 1.1, supabase_vault 0.3.2.
-- MANUAL: do not recreate Supabase-managed event triggers or schemas from this project snapshot.
-- MANUAL: review broad table grants to anon; snapshot preserves observed ACL, it does not endorse it.
