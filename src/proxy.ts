import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseConfigured } from "@/lib/supabase/env";
import { isConfiguredAdministrator } from "@/lib/auth/roles";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/quizzes",
  "/api/quizzes",
  "/admin",
  "/api/admin",
];
const AUTH_ROUTES = ["/login", "/register"];

export async function proxy(request: NextRequest) {
  if (!hasSupabaseConfigured()) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAdminRoute =
    pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  const isApiRoute = pathname.startsWith("/api/");
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  if (isProtected && !user) {
    if (isApiRoute) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(url);
  }

  if (isProtected && user) {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role, account_status")
      .eq("id", user.id)
      .maybeSingle();

    if (error || !profile) {
      if (isApiRoute) {
        return NextResponse.json(
          {
            error:
              "Perfil indisponível. Aplique a migration 006_account_roles.sql no Supabase.",
          },
          { status: 503 }
        );
      }
      const url = request.nextUrl.clone();
      url.pathname = "/account-setup";
      url.search = "";
      return NextResponse.redirect(url);
    }

    if (profile.account_status === "suspended") {
      if (isApiRoute) {
        return NextResponse.json(
          { error: "Esta conta está suspensa. Entre em contato com o suporte." },
          { status: 403 }
        );
      }
      const url = request.nextUrl.clone();
      url.pathname = "/account-suspended";
      url.search = "";
      return NextResponse.redirect(url);
    }

    const isAdministrator =
      profile.role === "administrator" ||
      isConfiguredAdministrator(user.email, user.email_confirmed_at);
    if (isAdminRoute && !isAdministrator) {
      if (isApiRoute) {
        return NextResponse.json(
          { error: "Acesso restrito ao administrador da plataforma." },
          { status: 403 }
        );
      }
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  if (isAuthRoute && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
