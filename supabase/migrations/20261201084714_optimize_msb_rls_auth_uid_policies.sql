alter policy msb_admins_select_self on public.msb_admins using (user_id = (select auth.uid()));
alter policy "Users can insert own MSB state" on public.msb_user_state with check ((select auth.uid()) = user_id);
alter policy "Users can read own MSB state" on public.msb_user_state using ((select auth.uid()) = user_id);
alter policy "Users can update own MSB state" on public.msb_user_state using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy profile_insert_own on public.profiles with check (id = (select auth.uid()));
alter policy profile_select_own on public.profiles using (id = (select auth.uid()));
alter policy profile_update_own on public.profiles using (id = (select auth.uid())) with check (id = (select auth.uid()));
