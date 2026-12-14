import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isVercelDomainsConfigured,
  requestVercelDomain,
} from "@/lib/domains/vercel";
import { getQuizOwnerFeatures } from "@/lib/billing/entitlements";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { data: quiz, error: quizError } = await supabase
    .from("quizzes")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (quizError) {
    return NextResponse.json(
      { error: "Não foi possível carregar o quiz." },
      { status: 500 }
    );
  }
  if (!quiz) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }

  const features = await getQuizOwnerFeatures(id);
  if (!features.customDomain) {
    return NextResponse.json({ error: "Domínio próprio está disponível nos planos Pro e Business." }, { status: 403 });
  }

  const { data: domain, error: domainError } = await supabase
    .from("quiz_domains")
    .select("hostname, verification")
    .eq("quiz_id", id)
    .maybeSingle();
  if (domainError) {
    return NextResponse.json(
      { error: "Não foi possível carregar o domínio cadastrado." },
      { status: 500 }
    );
  }
  if (!domain) {
    return NextResponse.json(
      { error: "Este quiz ainda não possui domínio cadastrado." },
      { status: 404 }
    );
  }
  if (!isVercelDomainsConfigured()) {
    return NextResponse.json(
      { error: "A integração de domínios não está configurada no servidor." },
      { status: 503 }
    );
  }

  let providerResult;
  try {
    providerResult = await requestVercelDomain("verify", domain.hostname);
  } catch (error) {
    console.error("Could not verify custom domain with Vercel.", error);
    return NextResponse.json(
      { error: "Não foi possível conectar à Vercel para verificar o domínio." },
      { status: 502 }
    );
  }

  if (!providerResult.ok && providerResult.status !== 400) {
    return NextResponse.json(
      {
        error:
          providerResult.data.error?.message ||
          "A Vercel não conseguiu verificar o domínio.",
      },
      { status: 502 }
    );
  }

  const verified = providerResult.ok && providerResult.data.verified === true;
  const verification = Array.isArray(providerResult.data.verification)
    ? providerResult.data.verification
    : domain.verification;
  const { error: updateError } = await supabase
    .from("quiz_domains")
    .update({
      status: verified ? "active" : "pending",
      verification,
    })
    .eq("quiz_id", id);
  if (updateError) {
    console.error("Could not save custom domain verification state.", updateError);
    return NextResponse.json(
      { error: "A verificação ocorreu, mas não foi possível atualizar o banco." },
      { status: 500 }
    );
  }

  if (!verified) {
    return NextResponse.json(
      {
        error:
          providerResult.data.error?.message ||
          "A Vercel ainda não confirmou o domínio. Confira o DNS e tente novamente.",
        domain: {
          hostname: domain.hostname,
          status: "pending",
          verification,
        },
      },
      { status: 409 }
    );
  }

  return NextResponse.json({
    domain: { hostname: domain.hostname, status: "active", verification: [] },
  });
}
