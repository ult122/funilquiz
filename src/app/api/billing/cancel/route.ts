import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta para gerenciar a assinatura." }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles")
    .select("mp_preapproval_id, billing_status")
    .eq("id", user.id).maybeSingle();
  if (!profile?.mp_preapproval_id || !["authorized", "pending"].includes(profile.billing_status)) {
    return NextResponse.json({ error: "Não há uma assinatura ou checkout para cancelar." }, { status: 409 });
  }
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!token) return NextResponse.json({ error: "A cobrança ainda não está configurada." }, { status: 503 });

  const response = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(profile.mp_preapproval_id)}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "cancelled" }),
  });
  if (!response.ok) {
    console.error("Mercado Pago subscription cancellation failed", { status: response.status });
    return NextResponse.json({ error: "Não foi possível cancelar a assinatura no Mercado Pago." }, { status: 502 });
  }
  const { error } = await admin.from("profiles").update({
    plan: "free",
    subscription_plan: null,
    pending_plan: null,
    billing_status: "cancelled",
    billing_period_end: null,
  }).eq("id", user.id);
  if (error) {
    console.error("Could not update cancelled subscription", error);
    return NextResponse.json({ error: "Assinatura cancelada, mas não foi possível atualizar a conta." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
