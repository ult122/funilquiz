import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLAN_CATALOG, type PlanId } from "@/lib/billing/plans";

const schema = z.object({ plan: z.enum(["pro", "business"]) });

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: "Entre na sua conta para contratar um plano." }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Plano inválido." }, { status: 400 });

  const { data: billingProfile } = await supabase.from("profiles")
    .select("billing_status")
    .eq("id", user.id)
    .maybeSingle();
  if (billingProfile?.billing_status === "pending") {
    return NextResponse.json({ error: "Você já tem um checkout aguardando confirmação. Conclua ou cancele esse checkout antes de iniciar outro." }, { status: 409 });
  }
  if (billingProfile?.billing_status === "authorized") {
    return NextResponse.json({ error: "Sua conta já tem uma assinatura ativa. Cancele a assinatura atual no Mercado Pago antes de trocar de plano." }, { status: 409 });
  }

  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!token || !appUrl) {
    return NextResponse.json({ error: "A cobrança ainda não está configurada. Tente novamente mais tarde." }, { status: 503 });
  }

  const plan = parsed.data.plan as PlanId;
  const response = await fetch("https://api.mercadopago.com/preapproval", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      reason: `Quiz Viral ${PLAN_CATALOG[plan].name}`,
      external_reference: user.id,
      payer_email: user.email,
      back_url: `${appUrl.replace(/\/$/, "")}/planos?checkout=return`,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: PLAN_CATALOG[plan].monthlyPrice,
        currency_id: "BRL",
      },
      status: "pending",
    }),
  });
  const result = await response.json().catch(() => null) as {
    id?: string; init_point?: string; message?: string;
  } | null;
  if (!response.ok || !result?.id || !result.init_point) {
    console.error("Mercado Pago subscription creation failed", { status: response.status, message: result?.message });
    return NextResponse.json({ error: "Não foi possível iniciar o checkout do Mercado Pago." }, { status: 502 });
  }

  const admin = createAdminClient();
  const { error } = await admin.from("profiles").update({
    pending_plan: plan,
    billing_status: "pending",
    mp_preapproval_id: result.id,
  }).eq("id", user.id);
  if (error) {
    console.error("Could not save pending subscription", error);
    return NextResponse.json({ error: "Checkout criado, mas não foi possível vincular à conta. Contate o suporte." }, { status: 500 });
  }
  return NextResponse.json({ checkoutUrl: result.init_point });
}
