import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/branding/BrandLogo";
import { PlanCards } from "@/components/billing/PlanCards";
import { getCurrentAccount } from "@/lib/auth/account";
import { normalizePlan } from "@/lib/billing/plans";

export default async function PlansPage() {
  const account = await getCurrentAccount();
  const loggedIn = account.kind === "ready";
  const currentPlan = account.kind === "ready" ? normalizePlan(account.plan) : "free";

  return (
    <main className="min-h-screen bg-[#f5f5f7] px-4 py-8 text-[#1d1d1f] sm:px-8 sm:py-12">
      <div className="mx-auto max-w-[1120px]">
        <header className="flex items-center justify-between">
          <BrandLogo className="text-[17px]" />
          <Link href={loggedIn ? "/dashboard" : "/"} className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-[#5f5f64] hover:bg-black/[0.045]"><ArrowLeft className="h-4 w-4" />{loggedIn ? "Dashboard" : "Início"}</Link>
        </header>
        <section className="pb-10 pt-14 text-center sm:pb-12 sm:pt-20">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#85858b]">Planos Quiz Viral</p>
          <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-semibold leading-tight tracking-[-0.065em] sm:text-6xl">Escolha o plano certo para seus quizzes.</h1>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-6 text-[#6e6e73] sm:text-base">Comece grátis e aumente sua operação quando precisar de mais respostas, integrações e colaboração.</p>
        </section>
        <PlanCards
          loggedIn={loggedIn}
          currentPlan={currentPlan}
          canCancelPending={account.kind === "ready" && account.billingStatus === "pending"}
        />
      </div>
    </main>
  );
}
