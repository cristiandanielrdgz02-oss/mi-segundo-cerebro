-- Trigger and event-trigger functions are invoked by PostgreSQL's trigger machinery.
-- They are not intended as callable PostgREST RPC endpoints.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
