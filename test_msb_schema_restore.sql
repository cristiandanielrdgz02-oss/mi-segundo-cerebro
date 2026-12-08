-- Isolated PostgreSQL 17 smoke restore for the catalog snapshot.
-- This intentionally shims only the Auth/Storage interfaces referenced by MSB.
-- It is NOT a full Supabase emulator or a production restore.
\set ON_ERROR_STOP on
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE supabase_admin NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY,
  last_sign_in_at timestamptz,
  raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE TABLE storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text NOT NULL,
  name text NOT NULL
);
CREATE FUNCTION storage.foldername(name text) RETURNS text[]
LANGUAGE sql IMMUTABLE STRICT
AS $$ SELECT (string_to_array(name, '/'))[1:greatest(array_length(string_to_array(name, '/'), 1)-1, 0)] $$;
GRANT USAGE ON SCHEMA auth, storage TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO PUBLIC;
GRANT EXECUTE ON FUNCTION storage.foldername(text) TO PUBLIC;
\i supabase/recovery/production_schema_snapshot_2026-12-03.sql
\i supabase/migrations/20261208004512_msb_restrict_public_schema_privileges.sql

DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM pg_tables WHERE schemaname='public';
  IF n <> 17 THEN RAISE EXCEPTION 'Expected 17 public tables, got %', n; END IF;
  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace
   WHERE s.nspname='public' AND c.relkind='r' AND c.relrowsecurity;
  IF n <> 17 THEN RAISE EXCEPTION 'Expected RLS on 17/17 tables, got %', n; END IF;
  SELECT count(*) INTO n FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid
   JOIN pg_namespace s ON s.oid=t.relnamespace WHERE s.nspname='public';
  IF n <> 70 THEN RAISE EXCEPTION 'Expected 70 constraints, got %', n; END IF;
  SELECT count(*) INTO n FROM pg_policies WHERE schemaname='public';
  IF n <> 21 THEN RAISE EXCEPTION 'Expected 21 public policies, got %', n; END IF;
  SELECT count(*) INTO n FROM pg_policies WHERE schemaname='storage' AND tablename='objects';
  IF n <> 7 THEN RAISE EXCEPTION 'Expected 7 Storage policies, got %', n; END IF;
  SELECT count(*) INTO n FROM pg_proc p JOIN pg_namespace s ON s.oid=p.pronamespace
   WHERE s.nspname='public' AND p.proname IN
    ('handle_new_user','msb_admin_dashboard_metrics','msb_consume_telemetry_rate_limit',
     'msb_finish_ai_usage','msb_reserve_ai_usage','msb_set_updated_at','rls_auto_enable');
  IF n <> 7 THEN RAISE EXCEPTION 'Expected 7 MSB functions, got %', n; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_event_trigger WHERE evtname='ensure_rls') THEN
    RAISE EXCEPTION 'MSB RLS event trigger missing';
  END IF;
END $$;

DO $security_check$
DECLARE n integer;
BEGIN
  IF has_table_privilege('authenticated','public.tasks','MAINTAIN')
     OR has_table_privilege('authenticated','public.tasks','TRUNCATE')
     OR has_table_privilege('authenticated','public.tasks','REFERENCES')
     OR has_table_privilege('authenticated','public.tasks','TRIGGER') THEN
    RAISE EXCEPTION 'Authenticated retains elevated table privileges on public.tasks';
  END IF;
  IF NOT (has_table_privilege('authenticated','public.tasks','SELECT')
      AND has_table_privilege('authenticated','public.tasks','INSERT')
      AND has_table_privilege('authenticated','public.tasks','UPDATE')
      AND has_table_privilege('authenticated','public.tasks','DELETE')) THEN
    RAISE EXCEPTION 'Expected CRUD grants for authenticated on public.tasks';
  END IF;
  IF NOT has_function_privilege('authenticated','public.msb_reserve_ai_usage(text)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.msb_finish_ai_usage(uuid,text,text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'The AI quota RPC grants were not preserved';
  END IF;
  IF has_function_privilege('anon','public.msb_reserve_ai_usage(text)','EXECUTE')
     OR has_function_privilege('anon','public.msb_finish_ai_usage(uuid,text,text,text)','EXECUTE')
     OR has_function_privilege('authenticated','public.msb_set_updated_at()','EXECUTE') THEN
    RAISE EXCEPTION 'A non-client or trigger-only function remains executable by a client role';
  END IF;
  SELECT count(*) INTO n
  FROM pg_default_acl d
  JOIN pg_namespace ns ON ns.oid=d.defaclnamespace
  CROSS JOIN LATERAL aclexplode(d.defaclacl) x
  WHERE ns.nspname='public' AND d.defaclrole=(SELECT oid FROM pg_roles WHERE rolname='postgres')
    AND d.defaclobjtype IN ('r','S','f')
    AND x.grantee IN (0, (SELECT oid FROM pg_roles WHERE rolname='anon'),
                         (SELECT oid FROM pg_roles WHERE rolname='authenticated'));
  IF n <> 0 THEN RAISE EXCEPTION 'Broad default privileges remain: % entries',n; END IF;
END
$security_check$;

-- Synthetic Auth trigger and two-user RLS isolation check.
INSERT INTO auth.users(id, raw_user_meta_data) VALUES
 ('11111111-1111-4111-8111-111111111111', '{"name":"A"}'),
 ('22222222-2222-4222-8222-222222222222', '{"name":"B"}');
DO $$ BEGIN
  IF (SELECT count(*) FROM public.profiles) <> 2 THEN
    RAISE EXCEPTION 'Auth profile trigger did not create both profiles';
  END IF;
END $$;
SET ROLE authenticated;
SET request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
INSERT INTO public.subjects(name) VALUES ('synthetic-user-a');
SET request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
DO $rls_check$ BEGIN
  IF auth.uid() IS DISTINCT FROM '22222222-2222-4222-8222-222222222222'::uuid THEN
    RAISE EXCEPTION 'Auth claim did not switch to synthetic user B';
  END IF;
  IF EXISTS (SELECT 1 FROM public.subjects WHERE name='synthetic-user-a') THEN
    RAISE EXCEPTION 'RLS exposed user A subject to user B';
  END IF;
END $rls_check$;
INSERT INTO public.subjects(name) VALUES ('synthetic-user-b');
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.subjects) <> 2 THEN
    RAISE EXCEPTION 'Expected two isolated synthetic subject rows';
  END IF;
END $$;
SELECT 'MSB isolated PostgreSQL 17 schema restore smoke test: PASS' AS result;
