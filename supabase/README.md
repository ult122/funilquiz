# Banco de dados e migrations (Supabase)

## Aplicar migrations

1. Crie um projeto no Supabase.
2. Copie `.env.example` para `.env.local` e preencha as chaves do Supabase e `CRON_SECRET`.
3. No SQL Editor ou via Supabase CLI, execute em ordem:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_storage_bucket.sql`
   - `supabase/migrations/003_authenticated_table_grants.sql`
   - `supabase/migrations/004_service_role_table_grants.sql`
   - `supabase/migrations/005_quiz_report_snapshot.sql`
   - `supabase/migrations/006_account_roles.sql`
   - `supabase/migrations/007_quiz_domains.sql`
   - `supabase/migrations/008_security_hardening.sql`
   - `supabase/migrations/009_plans_billing_collaboration.sql`
   - `supabase/migrations/010_admin_plan_overrides.sql`
   - `supabase/migrations/011_video_uploads.sql`
   - `supabase/migrations/012_mcp_oauth.sql`
   - `supabase/migrations/013_mcp_apply_quiz_design.sql`
   - `supabase/migrations/014_quizzes_insert_owner.sql`
   - `supabase/migrations/015_audio_uploads.sql`
   - `supabase/migrations/016_audio_mime_types.sql`
4. Em Authentication -> URL Configuration, configure o Site URL de produção e os Redirect URLs para `/api/auth/callback` em produção e desenvolvimento local.

Configure `PLATFORM_ADMIN_EMAILS` no servidor com os e-mails de administradores iniciais. Cadastros novos recebem o papel de cliente. A área `/admin` gerencia contas e funções administrativas.

No painel `/admin`, administradores podem conceder um plano manual a qualquer conta e promover contas a administradoras. O plano manual altera somente os recursos liberados; não cria nem modifica cobranças do Mercado Pago. Selecione `Automático` para voltar a usar o plano determinado pela assinatura.

A terceira migration concede privilégios SQL ao papel `authenticated` e a RLS restringe acesso aos dados do próprio usuário. A quarta concede privilégios ao `service_role`; use a chave desse papel apenas no servidor.

O bucket público `quiz-assets` aceita imagens e vídeos MP4/WebM. Vídeos são enviados diretamente ao Supabase Storage por URL temporária e têm limite de 20 MB por arquivo.

O bucket `quiz-assets` tambem aceita MP3, M4A, WAV, OGG, WebM, AAC e FLAC pelas migrations `015_audio_uploads.sql` e `016_audio_mime_types.sql`, com limite de 20 MB por arquivo. A migration 016 adiciona os MIME types de áudio sem remover os tipos de imagem e vídeo já permitidos.

## Planos e cobrança

Configure `MERCADO_PAGO_ACCESS_TOKEN` e `MERCADO_PAGO_WEBHOOK_SECRET` como variáveis do servidor. Registre `POST /api/billing/webhook` na aplicação do Mercado Pago para notificações de assinaturas. O servidor confirma cada notificação consultando a assinatura no Mercado Pago.

O Free permite um quiz e 100 sessões iniciadas por mês. O Pro permite quizzes ilimitados e 1.000 sessões iniciadas por mês. O Business tem sessões ilimitadas e edição compartilhada por convite. Pixels, domínio próprio e acesso a respostas parciais exigem Pro ou Business.

## Rotina de abandono

A função `public.mark_abandoned_sessions()` marca sessões sem atividade após `inactivity_timeout_minutes` (padrão: 30 min) como `abandoned`. Ela é executada ao abrir o Dashboard ou o painel de Participantes e via `POST /api/cron/mark-abandoned` com `Authorization: Bearer <CRON_SECRET>`.
