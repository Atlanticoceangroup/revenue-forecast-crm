-- Fecha a escalação de privilégio: antes desta migração, a policy de RLS
-- "Allow authenticated update own crm user" só restringia a LINHA (auth.uid() = id),
-- não as colunas. Qualquer usuário autenticado podia enviar um PATCH direto para
-- /rest/v1/crm_users com seu próprio id e setar role/allowed_business_units/seller_name,
-- virando admin sozinho. A policy de linha continua valendo; a concessão por coluna
-- abaixo garante que só o campo "name" possa ser alterado via API, mesmo na própria linha.
begin;

revoke update on public.crm_users from authenticated;
grant update (name) on public.crm_users to authenticated;

commit;
