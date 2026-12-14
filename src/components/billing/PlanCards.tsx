"use client";

import * as React from "react";
import Link from "next/link";
import { Check, LoaderCircle } from "lucide-react";
import { PLAN_CATALOG, formatPlanPrice, type PlanId } from "@/lib/billing/plans";

const features: Record<PlanId, string[]> = {
  free: ["1 quiz", "100 respostas por mês", "Editor e publicação", "Exportação CSV de respostas concluídas"],
  pro: ["Quizzes ilimitados", "1.000 respostas por mês", "Pixel da Meta e Google Ads", "Domínio próprio", "Acesso às respostas parciais", "Exportação CSV"],
  business: ["Tudo do Pro", "Respostas ilimitadas", "Edição compartilhada de quizzes", "Convide colaboradores por e-mail"],
};

export function PlanCards({ loggedIn, currentPlan = "free", canCancelPending = false }: { loggedIn: boolean; currentPlan?: PlanId; canCancelPending?: boolean }) {
  const [busy, setBusy] = React.useState<PlanId | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [cancelling, setCancelling] = React.useState(false);

  async function subscribe(plan: PlanId) {
    if (plan === "free") return;
    setBusy(plan);
    setError(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          window.location.assign(`/login?next=${encodeURIComponent("/planos")}`);
          return;
        }
        setError(data.error ?? "Não foi possível iniciar o checkout.");
        return;
      }
      window.location.assign(data.checkoutUrl);
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setBusy(null);
    }
  }

  async function cancelSubscription() {
    if (!window.confirm("Cancelar a assinatura? O acesso aos recursos pagos será encerrado.")) return;
    setCancelling(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/cancel", { method: "POST" });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Não foi possível cancelar a assinatura."); return; }
      window.location.reload();
    } catch { setError("Não foi possível conectar ao servidor. Tente novamente."); }
    finally { setCancelling(false); }
  }

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-3">
        {(Object.keys(PLAN_CATALOG) as PlanId[]).map((id) => {
          const plan = PLAN_CATALOG[id];
          const active = currentPlan === id;
          const featured = id === "pro";
          return (
            <article key={id} className={`relative flex flex-col rounded-3xl border p-6 sm:p-7 ${featured ? "border-[#1d1d1f] bg-[#1d1d1f] text-white shadow-xl" : "border-black/[0.08] bg-white/80 text-[#1d1d1f]"}`}>
              {featured && <span className="absolute right-6 top-6 rounded-full bg-white/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider">Mais escolhido</span>}
              <h2 className="text-xl font-semibold">{plan.name}</h2>
              <div className="mt-5 flex items-baseline gap-1">
                <span className="text-4xl font-semibold tracking-[-0.06em]">{formatPlanPrice(plan.monthlyPrice)}</span>
                <span className={featured ? "text-white/60" : "text-[#77777d]"}>/mês</span>
              </div>
              <p className={`mt-3 min-h-10 text-sm leading-6 ${featured ? "text-white/70" : "text-[#6e6e73]"}`}>
                {id === "free" ? "Para conhecer a plataforma e começar a captar respostas." : id === "pro" ? "Para operar vários quizzes e acompanhar todo o funil." : "Para equipes que precisam editar quizzes em conjunto."}
              </p>
              <ul className="mt-6 flex-1 space-y-3 border-t border-current/10 pt-5">
                {features[id].map((feature) => <li key={feature} className="flex gap-2.5 text-sm"><Check className={`mt-0.5 h-4 w-4 shrink-0 ${featured ? "text-emerald-300" : "text-emerald-700"}`} /><span>{feature}</span></li>)}
              </ul>
              {id === "free" ? (
                <div className="mt-7 space-y-2">
                  <Link href={loggedIn ? "/dashboard" : "/register"} className={`inline-flex h-11 w-full items-center justify-center rounded-full border px-5 text-sm font-semibold ${featured ? "border-white/20" : "border-black/10"}`}>
                    {active && loggedIn ? "Plano atual" : "Começar grátis"}
                  </Link>
                  {loggedIn && canCancelPending && currentPlan === "free" && (
                    <button type="button" onClick={() => void cancelSubscription()} disabled={cancelling} className="w-full py-2 text-xs text-rose-700 underline disabled:opacity-60">{cancelling ? "Cancelando..." : "Cancelar checkout pendente"}</button>
                  )}
                </div>
              ) : (
                active && loggedIn ? (
                  <div className="mt-7 space-y-2">
                    <button type="button" disabled className={`inline-flex h-11 w-full items-center justify-center rounded-full px-5 text-sm font-semibold opacity-70 ${featured ? "bg-white text-[#1d1d1f]" : "bg-[#1d1d1f] text-white"}`}>Plano atual</button>
                    <button type="button" onClick={() => void cancelSubscription()} disabled={cancelling} className="w-full py-2 text-xs text-rose-700 underline disabled:opacity-60">{cancelling ? "Cancelando..." : "Cancelar assinatura"}</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => void subscribe(id)} disabled={Boolean(busy)} className={`mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${featured ? "bg-white text-[#1d1d1f]" : "bg-[#1d1d1f] text-white"}`}>
                    {busy === id && <LoaderCircle className="h-4 w-4 animate-spin" />}
                    Assinar pelo Mercado Pago
                  </button>
                )
              )}
            </article>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
      <p className="mt-6 text-center text-xs leading-5 text-[#818188]">Cobrança recorrente mensal processada pelo Mercado Pago. Os recursos pagos são liberados após a confirmação da assinatura.</p>
    </>
  );
}
