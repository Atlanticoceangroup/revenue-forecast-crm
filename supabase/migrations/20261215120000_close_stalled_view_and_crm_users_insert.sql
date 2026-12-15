-- Fecha dois acessos encontrados na auditoria de 15/12/2026.
--
-- 1) public.crm_stalled_opportunities (criada por supabase.alerts-view.sql) era uma
--    view sem security_invoker: rodava com os direitos do dono e ignorava a RLS de
--    opportunities. Como o papel anon ainda tinha SELECT nela, qualquer pessoa com a
--    anon key (pública, vai no bundle) lia cliente, oportunidade, vendedor, valor e
--    próximo passo das oportunidades paradas. Vendedores logados também viam as dos
--    colegas. O app não usa esta view. Automações devem lê-la com a service_role key,
--    num servidor, nunca no navegador.
--
-- 2) A policy "Allow authenticated upsert own crm user" só conferia auth.uid() = id.
--    A migração 20261204120000 travou o UPDATE, mas o INSERT continuou livre: um
--    usuário recém-cadastrado podia criar o próprio perfil já como admin, com as duas
--    bases. Perfis agora são criados só por quem administra o projeto (SQL Editor ou
--    Table Editor), como descrito em CONFIGURACAO_LOGIN_PERMISSOES.md.
--
-- Idempotente: pode rodar mesmo que a view não exista neste projeto.
begin;

do $$
begin
  if exists (
    select 1 from pg_views where schemaname = 'public' and viewname = 'crm_stalled_opportunities'
  ) then
    execute 'alter view public.crm_stalled_opportunities set (security_invoker = true)';
    execute 'revoke all on public.crm_stalled_opportunities from anon, authenticated';
  end if;
end;
$$;

drop policy if exists "Allow authenticated upsert own crm user" on public.crm_users;
revoke insert on public.crm_users from anon, authenticated;

commit;
