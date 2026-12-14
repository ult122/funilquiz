import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PlanId } from "@/lib/billing/plans";

function validSignature(request: Request, resourceId: string) {
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET;
  const signature = request.headers.get("x-signature");
  const requestId = request.headers.get("x-request-id");
  if (!secret || !signature) return false;
  const parts = Object.fromEntries(signature.split(",").map((part) => {
    const [key, ...value] = part.trim().split("=");
    return [key, value.join("=")];
  }));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${resourceId.toLowerCase()};${requestId ? `request-id:${requestId};` : ""}ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const left = Buffer.from(expected, "hex");
  const right = Buffer.from(parts.v1, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const body = await request.json().catch(() => null) as {
    data?: { id?: string }; type?: string; action?: string;
  } | null;
  const resourceId = url.searchParams.get("data.id") ?? body?.data?.id;
  const topic = url.searchParams.get("type") ?? body?.type ?? body?.action ?? "";
  if (!resourceId || !validSignature(request, resourceId)) {
    return NextResponse.json({ error: "Assinatura do webhook inválida." }, { status: 401 });
  }
  if (topic && !topic.includes("subscription_preapproval")) {
    return NextResponse.json({ received: true });
  }

  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!token) return NextResponse.json({ error: "Integração não configurada." }, { status: 503 });
  const response = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(resourceId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    return NextResponse.json({ error: "Não foi possível confirmar a assinatura." }, { status: 502 });
  }
  const subscription = await response.json() as {
    id?: string; external_reference?: string; status?: string; next_payment_date?: string;
  };
  if (subscription.id !== resourceId || !subscription.external_reference) {
    return NextResponse.json({ received: true });
  }
  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles")
    .select("plan, pending_plan, subscription_plan, mp_preapproval_id")
    .eq("id", subscription.external_reference).maybeSingle();
  if (!profile || profile.mp_preapproval_id !== resourceId) return NextResponse.json({ received: true });

  const status = subscription.status;
  const isAuthorized = status === "authorized";
  const nextPayment = subscription.next_payment_date ? new Date(subscription.next_payment_date) : null;
  const updates = isAuthorized
    ? {
        plan: (profile.pending_plan ?? profile.subscription_plan ?? (profile.plan === "business" ? "business" : "pro")) as PlanId,
        subscription_plan: profile.pending_plan ?? profile.subscription_plan ?? (profile.plan === "business" ? "business" : "pro"),
        billing_status: "authorized",
        billing_period_start: new Date().toISOString(),
        billing_period_end: nextPayment && !Number.isNaN(nextPayment.getTime()) ? nextPayment.toISOString() : null,
        pending_plan: null,
      }
    : status === "cancelled"
      ? { plan: "free", billing_status: "cancelled", billing_period_end: null, pending_plan: null, subscription_plan: null }
      : status === "paused"
        ? { billing_status: "paused", billing_period_end: null, pending_plan: null }
      : { billing_status: "pending" };
  const { error } = await admin.from("profiles").update(updates).eq("id", subscription.external_reference);
  if (error) {
    console.error("Could not synchronize Mercado Pago subscription", error);
    return NextResponse.json({ error: "Não foi possível atualizar a assinatura." }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
