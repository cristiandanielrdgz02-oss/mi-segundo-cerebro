-- Restrict trigger-only SECURITY DEFINER functions from PostgREST RPC execution.
-- PostgreSQL continues to invoke these functions through their existing triggers.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
