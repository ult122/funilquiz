# Quiz Viral — Plataforma SaaS de Quizzes (Fase 1 MVP)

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

## Subdomínio e domínio próprio por quiz

Na aba **Domínio** do editor, cada quiz publicado pode ser acessado pelo
subdomínio gerado a partir do seu slug e, opcionalmente, por um domínio próprio.
O subdomínio exige um domínio raiz seu em `PLATFORM_DOMAIN` e um wildcard
configurado na Vercel (por exemplo, `*.seudominio.com`). Sem domínio próprio,
continue compartilhando pelo endereço padrão da Vercel (`/q/{slug}`). Um domínio
trazido pelo cliente pode ser conectado sem `PLATFORM_DOMAIN`: ele é adicionado
ao projeto Vercel pelo backend, fica pendente até a verificação de DNS e só
então serve o quiz. Para isso, configure `VERCEL_ACCESS_TOKEN`,
`VERCEL_PROJECT_ID` e, opcionalmente, `VERCEL_TEAM_ID`; o token nunca deve ser
exposto ao navegador.

Execute também `007_quiz_domains.sql` no Supabase. O plano Hobby da Vercel tem
limite de 50 domínios próprios por projeto; domínios curinga são suportados em
todos os planos e os subdomínios dos quizzes não são cadastrados um a um. Como
este produto é um SaaS, confirme se o plano escolhido permite o uso comercial
antes de disponibilizá-lo a clientes pagantes.

## Variáveis de Ambiente

Copie `.env.example` para `.env.local` e preencha:

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-anon-key-publica
SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key-privada
NEXT_PUBLIC_APP_URL=http://localhost:3000
PLATFORM_DOMAIN=seudominio.com
VERCEL_ACCESS_TOKEN=seu-token-de-acesso
VERCEL_PROJECT_ID=id-ou-nome-do-projeto
# Opcional quando o projeto pertence a uma equipe Vercel
VERCEL_TEAM_ID=
CRON_SECRET=defina-um-segredo-aleatorio-forte
PLATFORM_ADMIN_EMAILS=seu-email@exemplo.com
```

Em produção, defina `NEXT_PUBLIC_APP_URL` com o domínio público do projeto.
`PLATFORM_DOMAIN` é opcional e só deve ser preenchido quando você tiver um
domínio raiz próprio; configure-o e o wildcard correspondente na Vercel/DNS
antes de ativar os subdomínios.

> **Segurança:** nunca exponha `SUPABASE_SERVICE_ROLE_KEY` no frontend. Ela é utilizada apenas por código server-side através de `src/lib/supabase/admin.ts` (`import "server-only"`); nunca a envie ao navegador.

## Migrations do Banco de Dados (Supabase)

Execute os arquivos em ordem no **SQL Editor** do Supabase (ou via `supabase db push`):

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_storage_bucket.sql`
3. `supabase/migrations/003_authenticated_table_grants.sql`
4. `supabase/migrations/004_service_role_table_grants.sql`
5. `supabase/migrations/005_quiz_report_snapshot.sql`
6. `supabase/migrations/006_account_roles.sql`
7. `supabase/migrations/007_quiz_domains.sql`
8. `supabase/migrations/008_security_hardening.sql`
9. `supabase/migrations/009_plans_billing_collaboration.sql`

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
## Planos e cobrança

- **Free:** 1 quiz e até 100 respostas iniciadas por mês; sem pixel, domínio próprio ou acesso às respostas parciais.
- **Pro:** R$ 49,99/mês, quizzes ilimitados e até 1.000 respostas iniciadas por mês, com pixels, domínio próprio e respostas parciais.
- **Business:** R$ 99,99/mês, recursos do Pro, respostas ilimitadas e edição compartilhada por convite de e-mail.

Configure `MERCADO_PAGO_ACCESS_TOKEN` e `MERCADO_PAGO_WEBHOOK_SECRET` no ambiente do servidor. Cadastre `POST /api/billing/webhook` nas notificações da aplicação do Mercado Pago para eventos de assinaturas. Os recursos pagos são liberados após a confirmação do webhook. A cota conta sessões iniciadas durante o mês do calendário.
