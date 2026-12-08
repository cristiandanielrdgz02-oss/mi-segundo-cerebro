-- Least-privilege hardening for the exposed public schema (PostgreSQL 17).
-- Preserve the two authenticated RPCs intentionally used by the AI Worker.
-- RLS does not protect TRUNCATE/MAINTAIN and does not replace SQL privileges.
-- The migration role is not a member of supabase_admin, so its owner-managed
-- default ACL cannot be altered from this project migration. That remains tracked.
BEGIN;
REVOKE MAINTAIN, TRUNCATE, REFERENCES, TRIGGER
  ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.msb_reserve_ai_usage(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.msb_finish_ai_usage(uuid, text, text, text) TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;
COMMIT;
