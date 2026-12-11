import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export async function POST(request: NextRequest) {
  let credentials: unknown;
  try {
    credentials = await request.json();
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }

  if (
    !credentials ||
    typeof credentials !== "object" ||
    !("email" in credentials) ||
    typeof credentials.email !== "string" ||
    !("password" in credentials) ||
    typeof credentials.password !== "string"
  ) {
    return NextResponse.json({ error: "Informe e-mail e senha." }, { status: 400 });
  }

  const { url, anonKey } = getSupabasePublicEnv();
  let response = NextResponse.json({ ok: true });
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.signInWithPassword({
    email: credentials.email.trim(),
    password: credentials.password,
  });

  if (error) {
    const errorResponse = NextResponse.json(
      {
        error:
          error.message === "Invalid login credentials"
            ? "E-mail ou senha incorretos."
            : error.message,
      },
      { status: 401 }
    );
    response.cookies.getAll().forEach(({ name, value, ...options }) => {
      errorResponse.cookies.set(name, value, options);
    });
    return errorResponse;
  }

  return response;
}
