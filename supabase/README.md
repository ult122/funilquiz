# Banco de Dados e Migrations (Supabase)

## Como aplicar as migrations

1. Crie um projeto no [Supabase](https://supabase.com/).
2. Copie `.env.example` para `.env.local` e preencha:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `CRON_SECRET`
3. No **SQL Editor** do painel do Supabase (ou via Supabase CLI `supabase db push`), execute em ordem:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_storage_bucket.sql`
   - `supabase/migrations/003_authenticated_table_grants.sql`
   - `supabase/migrations/004_service_role_table_grants.sql`
   - `supabase/migrations/005_quiz_report_snapshot.sql`
   - `supabase/migrations/006_account_roles.sql`

Configure `PLATFORM_ADMIN_EMAILS` no ambiente do servidor com os e-mails de
administradores iniciais, separados por vírgula. Novos cadastros recebem o
papel de cliente. O administrador pode gerenciar contas, papéis e rótulos de
plano no painel `/admin`; os rótulos não aplicam limites nem cobrança nesta
etapa.

A terceira migration concede privilégios SQL ao papel `authenticated`, com a
RLS limitando o acesso aos dados do próprio usuário. A quarta concede
privilégios ao `service_role`, que deve ser usado apenas no servidor porque
ignora a RLS.
4. Em **Authentication -> URL Configuration**, configure:
   - Site URL: domínio público em produção (por exemplo, `https://seu-projeto.vercel.app`); use `http://localhost:3000` apenas para desenvolvimento local.
   - Redirect URLs: `https://seu-projeto.vercel.app/api/auth/callback` e `http://localhost:3000/api/auth/callback`.
   - Em produção, mantenha `NEXT_PUBLIC_APP_URL` igual ao domínio público em Vercel e faça um novo deploy após alterá-lo.

## Rotina de Abandono (Cron)

A função `public.mark_abandoned_sessions()` marca sessões sem atividade após `inactivity_timeout_minutes` (padrão 30 min) como `abandoned`.
Ela é executada:
- Sob demanda ao abrir o Dashboard ou o painel de Participantes; e
- Via endpoint `POST /api/cron/mark-abandoned` com cabeçalho `Authorization: Bearer <CRON_SECRET>` (compatível com Vercel Cron, GitHub Actions ou Supabase `pg_cron`).
