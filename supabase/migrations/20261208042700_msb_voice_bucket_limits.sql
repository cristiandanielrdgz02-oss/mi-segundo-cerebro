-- Etapa 2: límites explícitos del bucket privado de grabaciones de voz.
-- Antes: sin file_size_limit (solo el límite global del plan) y sin lista de tipos MIME,
-- por lo que un usuario autenticado podía guardar cualquier tipo de archivo en su carpeta.
-- 50 MB = límite global del plan gratuito; una clase de 2 h en Opus/WebM ocupa ~30 MB.
-- Solo cambia metadatos del bucket; no toca objetos ni políticas.
update storage.buckets
   set file_size_limit = 52428800,
       allowed_mime_types = array['audio/*']
 where id = 'voice-recordings';
