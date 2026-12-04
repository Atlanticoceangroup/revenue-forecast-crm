-- crm_options (listas suspensas de vendedor/segmento/serviço) hoje aceita
-- insert/update/delete de qualquer usuário autenticado, incluindo vendedores.
-- Um vendedor comum pode excluir um Serviço usado por outros times. Alinha com
-- o mesmo padrão já usado em "clients": só admin/manager mexem na lista
-- compartilhada; leitura continua liberada para todo mundo autenticado.
begin;

drop policy if exists "Allow authenticated insert crm options" on public.crm_options;
drop policy if exists "Allow authenticated update crm options" on public.crm_options;
drop policy if exists "Allow authenticated delete crm options" on public.crm_options;

create policy "Allow managers insert crm options"
  on public.crm_options
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.crm_users u
      where u.id = auth.uid() and u.role in ('admin', 'manager')
    )
  );

create policy "Allow managers update crm options"
  on public.crm_options
  for update
  to authenticated
  using (
    exists (
      select 1 from public.crm_users u
      where u.id = auth.uid() and u.role in ('admin', 'manager')
    )
  )
  with check (
    exists (
      select 1 from public.crm_users u
      where u.id = auth.uid() and u.role in ('admin', 'manager')
    )
  );

create policy "Allow managers delete crm options"
  on public.crm_options
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.crm_users u
      where u.id = auth.uid() and u.role in ('admin', 'manager')
    )
  );

commit;
