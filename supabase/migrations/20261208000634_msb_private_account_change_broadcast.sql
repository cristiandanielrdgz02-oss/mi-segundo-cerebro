-- MSB: aviso privado de cambios por cuenta, incluidas las ELIMINACIONES.
--
-- Motivo: Postgres Changes no aplica RLS a DELETE ni permite filtrarlos, por lo
-- que el cliente no escucha eliminaciones y otro dispositivo solo las ve en la
-- siguiente sincronización completa (hasta ~30 s). Supabase recomienda Broadcast
-- desde la base de datos con Realtime Authorization para datos sensibles.
--
-- Privacidad: el mensaje solo contiene la tabla y la operación (sin contenido ni
-- identificadores); se publica en el tema privado "msb-user:<uuid>" y la política
-- de realtime.messages solo permite a cada usuario autenticado escuchar su propio
-- tema. Nadie puede publicar en esos temas desde el cliente (no hay política INSERT).
-- Seguridad: si el aviso falla, la escritura del usuario NO se revierte.
-- No modifica datos, tablas ni políticas existentes. Idempotente.

create or replace function public.msb_broadcast_account_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
begin
  if owner_id is null then
    return null;
  end if;
  begin
    perform realtime.send(
      jsonb_build_object('table', tg_table_name, 'op', tg_op),
      'change',
      'msb-user:' || owner_id::text,
      true
    );
  exception when others then
    raise warning 'MSB: aviso de cambio omitido (%).', sqlstate;
  end;
  return null;
end;
$$;

revoke all on function public.msb_broadcast_account_change() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['tasks','class_schedule','study_topics','msb_quizzes','msb_voice_transcripts','msb_files','voice_recordings'] loop
    execute format('drop trigger if exists msb_broadcast_account_change on public.%I', t);
    execute format(
      'create trigger msb_broadcast_account_change after insert or update or delete on public.%I '
      'for each row execute function public.msb_broadcast_account_change()', t);
  end loop;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'realtime' and tablename = 'messages' and policyname = 'msb_receive_own_account_changes'
  ) then
    create policy msb_receive_own_account_changes on realtime.messages
      for select to authenticated
      using (
        realtime.messages.extension = 'broadcast'
        and (select realtime.topic()) = 'msb-user:' || (select auth.uid())::text
      );
  end if;
end $$;
