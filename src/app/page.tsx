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
    <div className="relative min-h-screen overflow-hidden bg-[#f5f5f7] text-[#1d1d1f]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-48 top-12 h-[560px] w-[560px] rounded-full bg-white/80 blur-[110px]" />
        <div className="absolute -right-52 top-[28rem] h-[620px] w-[620px] rounded-full bg-[#e6e9f0]/70 blur-[130px]" />
      </div>

      <header className="glass-toolbar sticky top-0 z-30 border-x-0 border-t-0">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.035em] text-[#1d1d1f]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-[#1d1d1f] text-white shadow-[0_8px_20px_-10px_rgba(0,0,0,0.5)]">
              <Zap className="h-4 w-4" />
            </span>
            QuizPulse
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <a
              href="#recursos"
              className="text-[13px] font-medium text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
            >
              Recursos
            </a>
            <a
              href="#como-funciona"
              className="text-[13px] font-medium text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
            >
              Como funciona
            </a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="rounded-full px-3 py-2 text-[13px] font-medium text-[#5f5f64] transition-colors hover:bg-black/[0.045] hover:text-[#1d1d1f] sm:px-4"
            >
              Entrar
            </Link>
            <Link
              href="/register"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1d1d1f] px-4 py-2.5 text-[12px] font-semibold text-white shadow-[0_8px_18px_-12px_rgba(0,0,0,0.7)] transition-all hover:-translate-y-0.5 hover:bg-black sm:px-5 sm:text-[13px]"
            >
              Começar grátis
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative">
        <section className="mx-auto max-w-[1440px] px-4 pb-20 pt-20 text-center sm:px-8 sm:pt-28">
          <div className="mx-auto max-w-[1000px]">
            <span className="glass-surface inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#65656b]">
              <Sparkles className="h-3.5 w-3.5 text-[#242428]" />
              Plataforma de quizzes interativos
            </span>

            <h1 className="mx-auto mt-8 max-w-[1000px] text-[clamp(3.2rem,8vw,6.8rem)] font-semibold leading-[0.98] tracking-[-0.075em] text-[#1d1d1f]">
              Sua captação não para no meio do caminho.
            </h1>

            <p className="mx-auto mt-7 max-w-[680px] text-[16px] leading-7 text-[#6e6e73] sm:text-[19px] sm:leading-8">
              Crie quizzes que continuam capturando respostas e leads, mesmo
              quando alguém não chega ao fim. Sem código, com cada etapa salva
              automaticamente.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/register"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[#1d1d1f] px-6 text-sm font-semibold text-white shadow-[0_14px_30px_-18px_rgba(0,0,0,0.65)] transition-all hover:-translate-y-0.5 hover:bg-black"
              >
                Criar meu primeiro quiz
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex h-12 items-center rounded-full border border-black/[0.09] bg-white/65 px-6 text-sm font-medium text-[#313136] backdrop-blur-xl transition-all hover:border-black/15 hover:bg-white"
              >
                Acessar dashboard
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] font-medium text-[#77777d]">
              <span>Editor visual sem código</span>
              <span className="hidden h-1 w-1 rounded-full bg-[#c4c4ca] sm:block" />
              <span>Respostas parciais salvas</span>
              <span className="hidden h-1 w-1 rounded-full bg-[#c4c4ca] sm:block" />
              <span>Personalização da sua marca</span>
            </div>
          </div>

          <div className="relative mx-auto mt-16 max-w-[1120px] sm:mt-24">
            <div className="pointer-events-none absolute -inset-x-10 -inset-y-8 rounded-[48px] bg-white/70 blur-3xl" />
            <div className="glass-surface relative rounded-[32px] p-2 sm:rounded-[40px] sm:p-3">
              <div className="grid overflow-hidden rounded-[26px] border border-black/[0.045] bg-white/80 lg:grid-cols-[0.96fr_1.04fr] sm:rounded-[32px]">
                <div className="flex flex-col justify-center px-6 py-10 text-left sm:px-10 sm:py-12 lg:px-12">
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#85858b]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1d1d1f]" />
                    Prévia de interface
                  </div>
                  <p className="mt-7 text-[12px] font-medium text-[#85858b]">
                    EXEMPLO DE EXPERIÊNCIA
                  </p>
                  <h2 className="mt-2 max-w-md text-[27px] font-semibold leading-[1.1] tracking-[-0.055em] text-[#202024] sm:text-[34px]">
                    O que você gostaria de melhorar no seu negócio?
                  </h2>
                  <div className="mt-7 space-y-2.5">
                    {[
                      "Atrair mais clientes",
                      "Converter mais oportunidades",
                      "Entender melhor meu público",
                    ].map((option, index) => (
                      <div
                        key={option}
                        className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-sm ${
                          index === 1
                            ? "border-[#bfc0c6] bg-[#f7f7f9] text-[#26262a] shadow-[0_4px_14px_rgba(20,20,25,0.045)]"
                            : "border-black/[0.07] bg-white/70 text-[#55555b]"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            index === 1
                              ? "border-[#1d1d1f] bg-[#1d1d1f] text-white"
                              : "border-[#d4d4d9] bg-white"
                          }`}
                        >
                          {index === 1 && <CheckCircle2 className="h-3 w-3" />}
                        </span>
                        {option}
                      </div>
                    ))}
                  </div>
                  <p className="mt-5 text-[11px] text-[#9a9aa0]">
                    Ilustração de exemplo — personalize cada pergunta no editor.
                  </p>
                </div>

                <div className="relative min-h-[390px] overflow-hidden border-t border-black/[0.045] bg-[#f0f1f4] p-5 sm:min-h-[470px] sm:p-8 lg:border-l lg:border-t-0">
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_68%_22%,rgba(255,255,255,0.98),transparent_58%)]" />
                  <div className="absolute -right-24 -top-20 h-72 w-72 rounded-full bg-white/80 blur-3xl" />
                  <div className="relative flex h-full min-h-[350px] flex-col">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#8b8b91]">
                          Visualização do fluxo
                        </p>
                        <p className="mt-1 text-[13px] font-semibold text-[#424248]">
                          Estrutura do quiz
                        </p>
                      </div>
                      <span className="rounded-full border border-white/80 bg-white/65 px-3 py-1.5 text-[10px] font-medium text-[#77777d] shadow-sm backdrop-blur-xl">
                        Editor visual
                      </span>
                    </div>

                    <div className="relative mx-auto mt-8 flex w-full max-w-[430px] flex-1 items-center justify-center">
                      <div className="absolute left-[18%] top-[18%] h-24 w-px bg-[#c9c9cf]" />
                      <div className="absolute left-[18%] top-[42%] h-px w-[34%] bg-[#c9c9cf]" />
                      <div className="absolute left-[52%] top-[42%] h-[28%] w-px bg-[#c9c9cf]" />
                      <div className="absolute left-[52%] top-[70%] h-px w-[21%] bg-[#c9c9cf]" />

                      <div className="glass-surface absolute left-0 top-[8%] w-[45%] rounded-2xl p-3.5 sm:p-4">
                        <div className="flex items-center gap-2 text-[10px] font-medium text-[#77777d]">
                          <Layers className="h-3.5 w-3.5 text-[#55555b]" />
                          Início
                        </div>
                        <div className="mt-3 h-2 w-4/5 rounded-full bg-[#d9d9de]" />
                        <div className="mt-2 h-2 w-3/5 rounded-full bg-[#e8e8eb]" />
                      </div>

                      <div className="glass-surface absolute left-[20%] top-[34%] z-10 w-[55%] rounded-[22px] p-4 shadow-[0_18px_42px_-24px_rgba(0,0,0,0.28)] sm:p-5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#89898f]">
                            Pergunta
                          </span>
                          <span className="rounded-md bg-[#f0f0f2] px-2 py-1 text-[9px] font-medium text-[#626268]">
                            Escolha única
                          </span>
                        </div>
                        <div className="mt-3 h-2.5 w-[88%] rounded-full bg-[#bdbdc4]" />
                        <div className="mt-2 h-2.5 w-[65%] rounded-full bg-[#e1e1e5]" />
                        <div className="mt-4 flex gap-2">
                          <span className="h-7 flex-1 rounded-lg border border-black/[0.06] bg-white/80" />
                          <span className="h-7 flex-1 rounded-lg border border-black/[0.06] bg-white/80" />
                        </div>
                      </div>

                      <div className="glass-surface absolute bottom-[5%] right-0 w-[48%] rounded-2xl p-3.5 sm:p-4">
                        <div className="flex items-center gap-2 text-[10px] font-medium text-[#77777d]">
                          <ShieldCheck className="h-3.5 w-3.5 text-[#55555b]" />
                          Resultado
                        </div>
                        <div className="mt-3 flex items-end gap-1.5">
                          <span className="h-5 w-5 rounded-md bg-[#d4d4da]" />
                          <span className="h-8 w-5 rounded-md bg-[#bdbdc4]" />
                          <span className="h-6 w-5 rounded-md bg-[#e0e0e4]" />
                          <span className="ml-auto h-2 w-16 rounded-full bg-[#e7e7ea]" />
                        </div>
                      </div>
                    </div>

                    <div className="relative mt-3 flex items-center justify-between border-t border-black/[0.06] pt-3 text-[10px] text-[#8a8a90]">
                      <span>Respostas salvas em cada etapa</span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#5b5b61]" />
                        Experiência personalizável
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="recursos"
          className="mx-auto max-w-[1280px] scroll-mt-24 px-4 pb-24 pt-4 sm:px-8 sm:pb-32"
        >
          <div
            id="como-funciona"
            className="scroll-mt-24 border-t border-black/[0.07] pt-14 sm:pt-20"
          >
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#85858b]">
                Uma plataforma completa, sem excesso
              </p>
              <h2 className="mt-4 text-[36px] font-semibold leading-[1.04] tracking-[-0.06em] text-[#1d1d1f] sm:text-[52px]">
                Simples para criar.
                <br />
                Completa para crescer.
              </h2>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              <article className="glass-surface rounded-[26px] p-6 sm:p-7">
                <span className="text-[11px] font-semibold tracking-[0.12em] text-[#929299]">
                  01 — CONSTRUA
                </span>
                <Layers className="mt-8 h-5 w-5 text-[#3d3d42]" />
                <h3 className="mt-4 text-lg font-semibold tracking-[-0.035em] text-[#252529]">
                  Editor visual intuitivo
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#6e6e73]">
                  Organize perguntas, personalize seu quiz e acompanhe a prévia
                  em desktop ou celular.
                </p>
              </article>

              <article className="glass-surface rounded-[26px] p-6 sm:p-7">
                <span className="text-[11px] font-semibold tracking-[0.12em] text-[#929299]">
                  02 — CAPTURE
                </span>
                <CheckCircle2 className="mt-8 h-5 w-5 text-[#3d3d42]" />
                <h3 className="mt-4 text-lg font-semibold tracking-[-0.035em] text-[#252529]">
                  Respostas preservadas
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#6e6e73]">
                  As respostas são salvas durante o preenchimento — inclusive
                  quando o visitante não conclui.
                </p>
              </article>

              <article className="glass-surface rounded-[26px] p-6 sm:p-7">
                <span className="text-[11px] font-semibold tracking-[0.12em] text-[#929299]">
                  03 — ENTENDA
                </span>
                <ShieldCheck className="mt-8 h-5 w-5 text-[#3d3d42]" />
                <h3 className="mt-4 text-lg font-semibold tracking-[-0.035em] text-[#252529]">
                  Dados sob seu controle
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#6e6e73]">
                  Analise respostas e configure consentimento, rastreamento e
                  destino após a conclusão.
                </p>
              </article>
            </div>

            <div className="mt-12 flex flex-col items-center justify-between gap-5 rounded-[28px] border border-white/80 bg-white/55 px-6 py-7 text-center shadow-[0_28px_90px_-64px_rgba(17,17,20,0.25)] backdrop-blur-2xl sm:flex-row sm:px-9 sm:text-left">
              <div>
                <h3 className="text-xl font-semibold tracking-[-0.04em] text-[#222226]">
                  Pronto para criar seu primeiro quiz?
                </h3>
                <p className="mt-1 text-sm text-[#74747a]">
                  Comece com um modelo ou crie do zero.
                </p>
              </div>
              <Link
                href="/register"
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#1d1d1f] px-5 text-sm font-semibold text-white transition-colors hover:bg-black"
              >
                Começar agora
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative border-t border-black/[0.06] bg-white/45 py-6 text-center text-xs text-[#89898f] backdrop-blur-xl">
        QuizPulse SaaS — Construtor de Quizzes e Captação de Leads
        <nav aria-label="Links legais" className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2">
          <Link href="/politica-de-privacidade" className="underline-offset-4 hover:text-[#1d1d1f] hover:underline">
            Política de Privacidade
          </Link>
          <Link href="/termos-de-uso" className="underline-offset-4 hover:text-[#1d1d1f] hover:underline">
            Termos de Uso
          </Link>
        </nav>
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
