-- Solo para el Supabase LOCAL y desechable del E2E de la aplicación real.
-- Completa lo que un volcado del esquema public no incluye y que producción sí
-- tiene (verificado en solo lectura el 2026-12-07): pertenencia a la publicación
-- de Realtime y los buckets/políticas privadas de Storage. Idempotente: solo crea
-- lo que falta; nunca borra ni modifica objetos existentes.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tasks','voice_recordings','class_schedule','study_topics','msb_quizzes','msb_voice_transcripts','msb_files'] LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE EXCEPTION 'Falta la tabla public.% en el esquema restaurado', t;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('msb-files', 'msb-files', false, 26214400), ('voice-recordings', 'voice-recordings', false, NULL)
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  spec text[];
  own text;
BEGIN
  FOREACH spec SLICE 1 IN ARRAY ARRAY[
    ['msb_files_storage_select_own','msb-files','SELECT'],
    ['msb_files_storage_insert_own','msb-files','INSERT'],
    ['msb_files_storage_update_own','msb-files','UPDATE'],
    ['msb_files_storage_delete_own','msb-files','DELETE'],
    ['voice_storage_select_own','voice-recordings','SELECT'],
    ['voice_storage_insert_own','voice-recordings','INSERT'],
    ['voice_storage_delete_own','voice-recordings','DELETE']
  ] LOOP
    IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = spec[1]) THEN
      CONTINUE;
    END IF;
    own := format('bucket_id = %L AND (storage.foldername(name))[1] = (SELECT auth.uid())::text', spec[2]);
    IF spec[3] = 'INSERT' THEN
      EXECUTE format('CREATE POLICY %I ON storage.objects FOR INSERT TO authenticated WITH CHECK (%s)', spec[1], own);
    ELSIF spec[3] = 'UPDATE' THEN
      EXECUTE format('CREATE POLICY %I ON storage.objects FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)', spec[1], own, own);
    ELSE
      EXECUTE format('CREATE POLICY %I ON storage.objects FOR %s TO authenticated USING (%s)', spec[1], spec[3], own);
    END IF;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
