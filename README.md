# QuizPulse — Plataforma SaaS de Quizzes (Fase 1 MVP)

Plataforma SaaS completa para criação, personalização, publicação e captação de leads (incluindo respostas parciais) inspirada no Typeform e Youform.

## Stack

- **Next.js 16** (App Router, SSR, Route Handlers, `src/proxy.ts`)
- **React 19** + **TypeScript**
- **Tailwind CSS 4**
- **Supabase** (PostgreSQL, Auth, Storage, Row Level Security)
- **@dnd-kit** (drag-and-drop de perguntas), **@xyflow/react** (fluxo avançado), **Motion** (transições suaves), **Zod** (validação)

## Editor de fluxo avançado

No editor do quiz, selecione **Avançado** para abrir a caixa de ferramentas,
o fluxograma e as propriedades. Perguntas criadas nesse modo ficam flutuantes
até serem conectadas: arraste o ponto azul da alternativa até a entrada de uma
pergunta ou selecione a alternativa e depois clique no destino. Use **Tela
cheia** para expandir o fluxo; `Esc` retorna ao editor normal.

## Pixels por quiz

No editor do quiz, abra a aba **Rastreamento** no painel à direita para
configurar o ID do Pixel da Meta ou o ID de conversão do Google Ads (`AW-...`).
Para enviar conversões ao Google Ads, informe também o rótulo da ação de
conversão.

Os quizzes publicados enviam `PageView` ao abrir e `Lead` ao concluir; no
Google Ads, o evento de conversão só é enviado quando há um rótulo configurado.
Os scripts não são carregados na pré-visualização. Se o quiz exigir aceite
explícito, eles só são carregados depois do aceite do participante.

## Domínio próprio por quiz

No editor, abra a aba **Domínio** para salvar o domínio ou subdomínio desejado
para aquele quiz. A aba traz instruções genéricas de DNS, mas a hospedagem ainda
não está integrada: verificação de DNS, roteamento e ativação do domínio
dependem de integrar o provedor de hospedagem. Até lá, o quiz continua usando
seu link padrão.

## Variáveis de Ambiente

Copie `.env.example` para `.env.local` e preencha:

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-anon-key-publica
SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key-privada
NEXT_PUBLIC_APP_URL=http://localhost:3000
CRON_SECRET=defina-um-segredo-aleatorio-forte
PLATFORM_ADMIN_EMAILS=seu-email@exemplo.com
```

Em produção, defina `NEXT_PUBLIC_APP_URL` com o domínio público do projeto
(por exemplo, `https://seu-projeto.vercel.app`) e faça um novo deploy.

> **Segurança:** nunca exponha `SUPABASE_SERVICE_ROLE_KEY` no frontend. Ela é utilizada apenas em `src/lib/supabase/admin.ts` (`import "server-only"`) dentro de Route Handlers validados por `resume_token`.

## Migrations do Banco de Dados (Supabase)

Execute os arquivos em ordem no **SQL Editor** do Supabase (ou via `supabase db push`):

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_storage_bucket.sql`
3. `supabase/migrations/003_authenticated_table_grants.sql`
4. `supabase/migrations/004_service_role_table_grants.sql`
5. `supabase/migrations/005_quiz_report_snapshot.sql`
6. `supabase/migrations/006_account_roles.sql`

Configure `PLATFORM_ADMIN_EMAILS` no ambiente do servidor com os e-mails de
administradores iniciais, separados por vírgula. Novos cadastros são clientes;
papéis, status de conta e plano só podem ser alterados pela área administrativa.
A exclusão permanente de um cliente também remove seus quizzes, respostas,
sessões e imagens enviadas; contas administradoras não podem ser excluídas por
essa ação.

The third migration grants SQL privileges to authenticated users, with Row
Level Security restricting access to their own data. The fourth grants
privileges to the server-only `service_role`; never expose its key to the
browser.

The fifth migration adds a JSON snapshot for personalized quiz results on
completed participant sessions.

Configure em **Authentication -> URL Configuration** a Redirect URL:
`http://localhost:3000/api/auth/callback` para desenvolvimento local e
`https://seu-projeto.vercel.app/api/auth/callback` para produção. Em produção,
use também o domínio do site como **Site URL**.

## Scripts Disponíveis

```bash
npm.cmd run dev        # Servidor de desenvolvimento
npm.cmd run typecheck  # Verificação de tipos TypeScript
npm.cmd run lint       # Lint ESLint
npm.cmd run test       # Testes automatizados (Vitest)
npm.cmd run build      # Build de produção Next.js
```

## Rotina de Abandono

As sessões inativas por mais de `inactivity_timeout_minutes` (padrão: 30 min) são marcadas automaticamente como `abandoned` via função SQL `mark_abandoned_sessions()`:
- Sob demanda ao abrir o Dashboard ou o painel de Participantes;
- Por chamada agendada em `POST /api/cron/mark-abandoned` com cabeçalho `Authorization: Bearer <CRON_SECRET>`.
