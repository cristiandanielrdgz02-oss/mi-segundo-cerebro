-- MSB: mínimo privilegio para la tabla de asignación administrativa.
-- El frontend no debe poder crear, cambiar ni eliminar roles.
begin;
revoke all privileges on table public.msb_admins from public, anon, authenticated;
grant select on table public.msb_admins to authenticated;
commit;
