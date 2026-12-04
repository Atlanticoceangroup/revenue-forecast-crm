-- HISTÓRICO: este arquivo é o schema inicial e, sozinho, não reflete mais as
-- permissões em uso. As policies "to authenticated ... using (true)" abaixo
-- foram substituídas por regras por papel/base em supabase.auth-history-permissions.sql
-- e supabase.business-units-clients.sql, e por travas adicionais em
-- supabase/migrations/. Para um projeto novo, aplique supabase/migrations/ (ou
-- este arquivo seguido, nesta ordem, por auth-history-permissions.sql,
-- business-units-clients.sql e o conteúdo de supabase/migrations/) — nunca só este.
create table if not exists public.opportunities (
  id text primary key,
  client_name text not null,
  opportunity_name text not null,
  segment text not null default 'Não informado',
  service text not null default 'Não informado',
  seller text not null,
  value numeric not null default 0,
  entered_at date not null,
  last_interaction_at date not null,
  next_step text not null,
  probability integer not null default 0,
  source text not null,
  lead_type text not null,
  stage text not null,
  priority text not null,
  temperature text not null,
  closed_at date,
  stage_history jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.opportunities enable row level security;

create policy "Allow authenticated read"
  on public.opportunities
  for select
  to authenticated
  using (true);

create policy "Allow authenticated insert"
  on public.opportunities
  for insert
  to authenticated
  with check (true);

create policy "Allow authenticated update"
  on public.opportunities
  for update
  to authenticated
  using (true)
  with check (true);

create policy "Allow authenticated delete"
  on public.opportunities
  for delete
  to authenticated
  using (true);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists opportunities_set_updated_at on public.opportunities;

create trigger opportunities_set_updated_at
before update on public.opportunities
for each row
execute function public.set_updated_at();

create table if not exists public.crm_options (
  id bigserial primary key,
  option_type text not null check (option_type in ('seller', 'segment', 'service')),
  name text not null,
  created_at timestamptz not null default now(),
  unique (option_type, name)
);

alter table public.crm_options enable row level security;

create policy "Allow authenticated read crm options"
  on public.crm_options
  for select
  to authenticated
  using (true);

create policy "Allow authenticated insert crm options"
  on public.crm_options
  for insert
  to authenticated
  with check (true);

create policy "Allow authenticated update crm options"
  on public.crm_options
  for update
  to authenticated
  using (true)
  with check (true);

create policy "Allow authenticated delete crm options"
  on public.crm_options
  for delete
  to authenticated
  using (true);
