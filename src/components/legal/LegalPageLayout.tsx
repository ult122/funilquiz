import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/branding/BrandLogo";

export function LegalPageLayout({
  title,
  updatedAt,
  children,
}: {
  title: string;
  updatedAt: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#f5f5f7] px-4 py-8 text-[#242428] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 flex items-center justify-between gap-4">
          <BrandLogo className="text-base" />
          <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/75 px-4 py-2 text-sm font-medium text-[#55555b] hover:bg-white">
            <ArrowLeft className="h-4 w-4" /> Voltar ao site
          </Link>
        </header>

        <article className="rounded-[28px] border border-black/[0.06] bg-white p-6 shadow-[0_20px_70px_-45px_rgba(0,0,0,0.25)] sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#77777d]">Quiz Viral</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">{title}</h1>
          <p className="mt-3 text-sm text-[#77777d]">Última atualização: {updatedAt}</p>
          <div className="legal-copy mt-8 space-y-7 text-[15px] leading-7 text-[#45454b]">
            {children}
          </div>
        </article>

        <footer className="flex flex-wrap justify-center gap-x-6 gap-y-2 py-7 text-sm text-[#68686e]">
          <Link href="/politica-de-privacidade" className="hover:text-[#1d1d1f]">Política de Privacidade</Link>
          <Link href="/termos-de-uso" className="hover:text-[#1d1d1f]">Termos de Uso</Link>
        </footer>
      </div>
    </main>
  );
}
