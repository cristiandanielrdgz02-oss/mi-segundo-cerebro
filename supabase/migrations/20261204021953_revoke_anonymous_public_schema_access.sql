-- MSB requires authentication before accessing academic data.
-- Remove inherited anonymous table/sequence grants; RLS remains enabled.
begin;
revoke all privileges on all tables in schema public from anon;
revoke all privileges on all sequences in schema public from anon;
commit;
