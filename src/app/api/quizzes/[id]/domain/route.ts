import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  getQuizSubdomainHostname,
  isReservedPlatformHostname,
} from "@/lib/domains/hostnames";
import {
  isVercelDomainsConfigured,
  requestVercelDomain,
} from "@/lib/domains/vercel";
import { normalizeCustomDomain } from "@/lib/quiz/tracking";
import { getQuizOwnerFeatures } from "@/lib/billing/entitlements";

const domainSchema = z.object({
  hostname: z.string().trim().min(1).max(253),
});

function getErrorMessage(
  data: { error?: { message?: string } },
  fallback: string
) {
  return data.error?.message || fallback;
}

export async function GET(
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
    .select("id, subdomain")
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
    return NextResponse.json({ domain: null, subdomainHostname: getQuizSubdomainHostname(quiz.subdomain), domainsConfigured: false, featureAvailable: false });
  }

  const { data: domain, error } = await supabase
    .from("quiz_domains")
    .select("hostname, status, verification")
    .eq("quiz_id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Não foi possível carregar o domínio do quiz." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    domain,
    subdomainHostname: getQuizSubdomainHostname(quiz.subdomain),
    domainsConfigured: isVercelDomainsConfigured(),
    featureAvailable: true,
  });
}

export async function POST(
  request: Request,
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

  const body = await request.json().catch(() => null);
  const parsed = domainSchema.safeParse(body);
  const hostname = parsed.success
    ? normalizeCustomDomain(parsed.data.hostname)
    : null;
  if (!hostname) {
    return NextResponse.json(
      { error: "Informe um domínio válido, sem protocolo ou caminho." },
      { status: 400 }
    );
  }
  if (isReservedPlatformHostname(hostname)) {
    return NextResponse.json(
      { error: "Use um domínio externo; endereços da plataforma são reservados." },
      { status: 400 }
    );
  }
  if (!isVercelDomainsConfigured()) {
    return NextResponse.json(
      {
        error:
          "A integração de domínios ainda não está configurada neste servidor.",
      },
      { status: 503 }
    );
  }

  const { data: existing, error: existingError } = await supabase
    .from("quiz_domains")
    .select("hostname, status")
    .eq("quiz_id", id)
    .maybeSingle();
  if (existingError) {
    return NextResponse.json(
      { error: "Não foi possível verificar os domínios atuais do quiz." },
      { status: 500 }
    );
  }
  if (existing) {
    return NextResponse.json(
      {
        error:
          existing.hostname === hostname
            ? "Este domínio já está cadastrado. Atualize a verificação ou remova-o antes de cadastrá-lo novamente."
            : `Remova ${existing.hostname} antes de cadastrar outro domínio.`,
      },
      { status: 409 }
    );
  }

  const { error: reserveError } = await supabase.from("quiz_domains").insert({
    quiz_id: id,
    hostname,
    status: "pending",
    verification: [],
  });
  if (reserveError) {
    return NextResponse.json(
      {
        error:
          reserveError.code === "23505"
            ? "Este domínio já está vinculado a outro quiz."
            : "Não foi possível reservar este domínio.",
      },
      { status: reserveError.code === "23505" ? 409 : 500 }
    );
  }

  let providerResult;
  try {
    providerResult = await requestVercelDomain("add", hostname);
  } catch (error) {
    const { error: cleanupError } = await supabase
      .from("quiz_domains")
      .delete()
      .eq("quiz_id", id);
    if (cleanupError) {
      console.error("Could not release custom domain reservation.", cleanupError);
      return NextResponse.json(
        {
          error:
            "A Vercel não cadastrou o domínio e a reserva pendente não foi removida do banco. Contate o suporte.",
        },
        { status: 500 }
      );
    }
    console.error("Could not register custom domain with Vercel.", error);
    return NextResponse.json(
      { error: "Não foi possível conectar à Vercel para cadastrar o domínio." },
      { status: 502 }
    );
  }

  if (!providerResult.ok) {
    const { error: cleanupError } = await supabase
      .from("quiz_domains")
      .delete()
      .eq("quiz_id", id);
    if (cleanupError) {
      console.error("Could not release custom domain reservation.", cleanupError);
      return NextResponse.json(
        {
          error:
            "A Vercel recusou o domínio e a reserva pendente não foi removida do banco. Contate o suporte.",
        },
        { status: 500 }
      );
    }
    return NextResponse.json(
      {
        error: getErrorMessage(
          providerResult.data,
          "A Vercel não aceitou o cadastro deste domínio."
        ),
      },
      { status: providerResult.status === 409 ? 409 : 502 }
    );
  }

  const verification = Array.isArray(providerResult.data.verification)
    ? providerResult.data.verification
    : [];
  const status = providerResult.data.verified === true ? "active" : "pending";
  const { error: updateError } = await supabase
    .from("quiz_domains")
    .update({ status, verification })
    .eq("quiz_id", id);

  if (updateError) {
    const rollback = await requestVercelDomain("remove", hostname).catch(
      (error: unknown) => {
        console.error("Could not roll back Vercel domain registration.", error);
        return null;
      }
    );
    if (rollback?.ok) {
      const { error: cleanupError } = await supabase
        .from("quiz_domains")
        .delete()
        .eq("quiz_id", id);
      if (cleanupError) {
        console.error("Could not release rolled-back custom domain reservation.", cleanupError);
      }
    }
    console.error("Could not save Vercel domain state in Supabase.", updateError);
    return NextResponse.json(
      {
        error:
          "A Vercel recebeu o domínio, mas não foi possível salvar seu estado no banco. Tente atualizar a verificação.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    domain: { hostname, status, verification },
  });
}

export async function DELETE(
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

  const { data: domain, error: domainError } = await supabase
    .from("quiz_domains")
    .select("hostname")
    .eq("quiz_id", id)
    .maybeSingle();
  if (domainError) {
    return NextResponse.json(
      { error: "Não foi possível carregar o domínio cadastrado." },
      { status: 500 }
    );
  }
  if (!domain) return NextResponse.json({ success: true });

  if (!isVercelDomainsConfigured()) {
    return NextResponse.json(
      { error: "A integração de domínios não está configurada no servidor." },
      { status: 503 }
    );
  }

  try {
    const providerResult = await requestVercelDomain("remove", domain.hostname);
    if (!providerResult.ok && providerResult.status !== 404) {
      return NextResponse.json(
        {
          error: getErrorMessage(
            providerResult.data,
            "A Vercel não conseguiu remover o domínio."
          ),
        },
        { status: 502 }
      );
    }
  } catch (error) {
    console.error("Could not remove custom domain from Vercel.", error);
    return NextResponse.json(
      { error: "Não foi possível conectar à Vercel para remover o domínio." },
      { status: 502 }
    );
  }

  const { error: deleteError } = await supabase
    .from("quiz_domains")
    .delete()
    .eq("quiz_id", id);
  if (deleteError) {
    return NextResponse.json(
      { error: "O domínio foi removido da Vercel, mas não do banco de dados." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
