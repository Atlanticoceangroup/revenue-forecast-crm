-- Antes desta migração, a policy de insert em opportunity_history tinha
-- "with check (true)": qualquer usuário autenticado podia gravar uma linha de
-- histórico para qualquer opportunity_id, com changed_by_name/changed_by_email
-- livres (não derivados de auth.users). Isso permitia forjar o log de auditoria
-- em nome de outra pessoa. O app já envia changed_by = id do usuário logado
-- (ver recordStageMove em src/services/opportunityRepository.ts), então travar
-- isso na policy não muda nenhum comportamento legítimo do app.
begin;

drop policy if exists "Allow authenticated insert opportunity history" on public.opportunity_history;

create policy "Allow authenticated insert opportunity history"
  on public.opportunity_history
  for insert
  to authenticated
  with check (changed_by = auth.uid());

commit;
