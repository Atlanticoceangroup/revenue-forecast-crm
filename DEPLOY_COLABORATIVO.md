# Deploy colaborativo do Revenue Forecast CRM

Este projeto precisa de duas partes para gerar um link compartilhavel:

1. **Frontend hospedado**: Vercel, Netlify ou Firebase Hosting.
2. **Banco central**: Supabase, Firebase ou outro backend.

## Caminho recomendado

Use **Vercel + Supabase**.

### 1. Criar o banco no Supabase

1. Acesse `https://supabase.com`.
2. Crie um novo projeto.
3. Abra `SQL Editor`.
4. Execute os arquivos SQL **nesta ordem exata** (não execute só o primeiro —
   `supabase.schema.sql` sozinho libera leitura/escrita para qualquer usuário
   autenticado, sem distinção de papel ou base):
   1. `supabase.schema.sql`
   2. `supabase.auth-history-permissions.sql`
   3. `supabase.business-units-clients.sql`
   4. `supabase.segment-service-options.sql`
   5. `supabase.seller-options.sql`
   6. `supabase.alerts-view.sql`
   7. Todo o conteúdo de `supabase/migrations/`, em ordem de data (ou rode
      `supabase db push` se tiver o Supabase CLI configurado).
5. Em `Authentication > Sign In / Providers`, desligue `Allow new users to sign up`.
   Usuários e perfis são criados por quem administra o CRM, como descrito em
   `CONFIGURACAO_LOGIN_PERMISSOES.md`. A view de alertas (`supabase.alerts-view.sql`)
   não é usada pelo app e não fica liberada para `anon` nem `authenticated`.
6. `supabase.public-pilot.sql` foi removido do repositório: era um atalho
   temporário para piloto sem login (liberava leitura/escrita anônima) e não
   deve ser recriado nem executado.
7. Copie:
   - `Project URL`
   - `anon public key`

### 2. Configurar variaveis do app

Crie um arquivo `.env` com:

```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon-publica
```

No deploy da Vercel, configure essas mesmas variaveis em:

`Project Settings > Environment Variables`

### 3. Publicar na Vercel

1. Suba este projeto para um repositorio GitHub.
2. Acesse `https://vercel.com`.
3. Clique em `Add New Project`.
4. Importe o repositorio.
5. Configure:
   - Framework: Vite
   - Build command: `npm run build`
   - Output directory: `dist`
6. Adicione as variaveis do Supabase.
7. Clique em `Deploy`.

Ao final, a Vercel gera um link como:

```text
https://revenue-forecast-crm.vercel.app
```

Esse link pode ser compartilhado com gestor e vendedores.

## Observacao sobre seguranca

O schema atual esta preparado para uso com usuarios autenticados no Supabase.
Para colaboracao real em producao, o proximo passo ideal e adicionar login.

Fluxo sugerido:

- gestor acessa tudo;
- vendedor acessa suas proprias oportunidades;
- todos editam em tempo real no mesmo banco;
- exportacao CSV continua disponivel para Google Sheets.

## Alternativa rapida, menos segura (descontinuada)

Havia um atalho para liberar leitura/escrita anônima no Supabase para um piloto interno. Foi removido: os dados são comerciais e sensíveis, e a anon key é pública (vai no bundle do app), então qualquer policy anônima equivale a dado aberto na internet. Sempre use login.

## Proximas evolucoes

- Login por email.
- Permissao por perfil: gestor, vendedor, SDR.
- Historico de movimentacoes por card.
- Comentarios por oportunidade.
- Exportacao automatica para Google Sheets.
- Relatorios executivos por vendedor.
- IA para prever risco de perda e probabilidade de fechamento.
