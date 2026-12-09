import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowRight, CheckCircle2, Layers, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { QuizPlayer } from "@/components/player/QuizPlayer";
import { getPublishedQuizByHostname } from "@/lib/quiz/publicLoader";
import {
  getPlatformDomain,
  isPlatformSubdomain,
  normalizeRequestHostname,
} from "@/lib/domains/hostnames";

function PlatformHomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-slate-50 via-white to-slate-50">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 h-16">
          <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Zap className="h-4 w-4" />
            </span>
            QuizPulse
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Entrar
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 transition-colors"
            >
              Criar conta grátis
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-4 sm:px-6 pt-16 pb-20 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            <Sparkles className="h-3.5 w-3.5" />
            Publique seu primeiro quiz em menos de 5 minutos
          </span>

          <h1 className="mt-6 text-4xl sm:text-6xl font-bold tracking-tight text-slate-900 leading-[1.1]">
            Quizzes interativos que capturam{" "}
            <span className="text-blue-600">até quem não chega ao fim</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600">
            Crie funis estilo Typeform sem escrever uma linha de código. Cada resposta,
            nome, e-mail e WhatsApp é salvo automaticamente em tempo real — mesmo em
            respostas parciais.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-3.5 text-base font-semibold text-white shadow-md hover:bg-blue-700 transition-all"
            >
              Criar meu primeiro quiz
              <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-base font-medium text-slate-700 hover:bg-slate-50 transition-all"
            >
              Acessar Dashboard
            </Link>
          </div>

          <div className="mt-16 grid gap-6 sm:grid-cols-3 text-left">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Layers className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Editor visual em 3 painéis
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Reorganize perguntas com drag-and-drop, personalize cores, logotipo e
                visualize em desktop e celular em tempo real.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Salvamento automático real
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Cada interação cria e atualiza a sessão no banco na hora, com recuperação de
                progresso e identificação automática de abandono.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Conversão e LGPD prontos
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Avanço automático suave, redirecionamento pós-salvamento para checkout ou
                WhatsApp e aviso de consentimento configurável.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        QuizPulse SaaS — Construtor de Quizzes e Captação de Leads
      </footer>
    </div>
  );
}

async function TenantHomePage() {
  const requestHeaders = await headers();
  const hostname = normalizeRequestHostname(requestHeaders.get("host"));
  const platformDomain = getPlatformDomain();
  const isLocalHost = hostname === "localhost" || hostname === "127.0.0.1";
  const isVercelPreviewHost = Boolean(hostname?.endsWith(".vercel.app"));
  const isPlatformRoot = Boolean(
    platformDomain &&
      hostname &&
      (hostname === platformDomain || hostname === `www.${platformDomain}`)
  );

  if (
    hostname &&
    !isPlatformRoot &&
    !isLocalHost &&
    !isVercelPreviewHost
  ) {
    const quiz = await getPublishedQuizByHostname(hostname);
    if (quiz?.snapshot) {
      return <QuizPlayer snapshot={quiz.snapshot} isPreview={false} />;
    }

    if (isPlatformSubdomain(hostname, platformDomain)) {
      notFound();
    }

    notFound();
  }

  return <PlatformHomePage />;
}

export default function HomePage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
        </div>
      }
    >
      <TenantHomePage />
    </React.Suspense>
  );
}
