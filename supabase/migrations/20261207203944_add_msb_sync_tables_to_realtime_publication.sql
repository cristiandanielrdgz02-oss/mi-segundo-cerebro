-- MSB: emitir Postgres Changes para todos los módulos que el cliente escucha.
-- No modifica datos, RLS ni permisos. Cada suscripción del cliente filtra por
-- user_id=eq.<uuid> y Realtime aplica RLS SELECT a INSERT/UPDATE.
-- Idempotente: solo añade las tablas que aún no pertenecen a la publicación.
do $$
declare
  t text;
begin
  foreach t in array array['class_schedule','study_topics','msb_quizzes','msb_voice_transcripts','msb_files'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
