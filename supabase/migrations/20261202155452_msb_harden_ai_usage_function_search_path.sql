begin;
alter function public.msb_reserve_ai_usage(text) set search_path = pg_catalog, public;
alter function public.msb_finish_ai_usage(uuid, text, text, text) set search_path = pg_catalog, public;
commit;
