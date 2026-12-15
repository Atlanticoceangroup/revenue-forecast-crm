# Configuração: login, permissões e histórico

Esta evolução adiciona:

- login via Supabase Auth;
- tabela `crm_users` para perfil de acesso;
- gestor vê e edita todas as oportunidades;
- vendedor vê e edita apenas oportunidades em que `seller` = `seller_name`;
- histórico de movimentações em `opportunity_history`;
- exclusão de oportunidade apenas para gestor.

## 1. Aplicar SQL no Supabase

No Supabase, abra **SQL Editor** e execute:

`supabase.auth-history-permissions.sql`

## 2. Bloquear cadastro público

Em **Authentication > Sign In / Providers**, desligue **Allow new users to sign up**.

Com o cadastro aberto, qualquer pessoa com a URL do projeto cria uma conta. Só quem
administra o CRM deve criar usuários.

## 3. Criar usuários no Supabase Auth

1. Vá em **Authentication > Users**.
2. Clique em **Add user**.
3. Informe e-mail e senha de cada pessoa.
4. Marque como confirmado, se o Supabase oferecer essa opção.

## 4. Criar o perfil em `crm_users`

O app não cria mais o perfil sozinho. Sem perfil, a pessoa vê "Seu acesso ao CRM ainda
não foi liberado" e a sessão é encerrada.

No **SQL Editor**, crie o perfil usando o e-mail cadastrado no passo anterior:

```sql
insert into public.crm_users (id, email, name, role, seller_name, allowed_business_units)
select id, email, 'Nome Exibido', 'seller', 'Nome Exibido', array['freight_projects']
from auth.users
where email = 'vendedor@empresa.com';
```

- `name`: nome exibido no app;
- `role`: `admin`, `manager` ou `seller`;
- `seller_name`: nome exatamente igual ao vendedor nos cards;
- `allowed_business_units`: `freight_projects`, `maritime_port` ou as duas.

Para mudar papel, nome de vendedor ou bases depois, use o **Table Editor > crm_users**.
Pela API, o próprio usuário só consegue alterar `name`.

## Desligar o acesso de quem saiu da empresa

Em **Authentication > Users**, abra o usuário e use **Ban user** (ou exclua o usuário).
Excluir o usuário remove o perfil em `crm_users`; as oportunidades e o histórico continuam
no banco.

## Regras aplicadas

- `manager`: visualiza, edita e exclui qualquer oportunidade.
- `seller`: visualiza e edita apenas oportunidades atribuídas ao seu `seller_name`.
- movimentações de etapa são registradas com usuário, origem, destino e data/hora.

## Observação importante

O valor de `seller_name` precisa ser idêntico ao nome usado no campo **Vendedor** do card.
