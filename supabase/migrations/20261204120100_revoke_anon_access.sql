-- Remove qualquer acesso anônimo (sem login) que tenha sobrado do piloto inicial
-- (supabase.public-pilot.sql / supabase.segment-service-options.sql). A anon key é
-- pública (vai embutida no bundle do app), então qualquer policy "to anon" numa
-- tabela de negócio equivale a dado aberto na internet. Idempotente: pode rodar
-- mesmo que essas policies já tenham sido removidas manualmente.
begin;

drop policy if exists "Allow anon read pilot" on public.opportunities;
drop policy if exists "Allow anon insert pilot" on public.opportunities;
drop policy if exists "Allow anon update pilot" on public.opportunities;
drop policy if exists "Allow anon delete pilot" on public.opportunities;

drop policy if exists "Allow anon read crm options pilot" on public.crm_options;
drop policy if exists "Allow anon insert crm options pilot" on public.crm_options;
drop policy if exists "Allow anon update crm options pilot" on public.crm_options;
drop policy if exists "Allow anon delete crm options pilot" on public.crm_options;

revoke all on public.opportunities from anon;
revoke all on public.crm_options from anon;
revoke all on public.clients from anon;
revoke all on public.crm_users from anon;
revoke all on public.opportunity_history from anon;
revoke all on public.crm_business_units from anon;

commit;
