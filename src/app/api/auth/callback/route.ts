import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL;
  let origin = requestUrl.origin;
  if (configuredOrigin) {
    try {
      const configured = new URL(configuredOrigin);
      const isLoopback = (hostname: string) =>
        hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
      const productionPointingToLocal =
        process.env.NODE_ENV === "production" &&
        isLoopback(configured.hostname) &&
        !isLoopback(requestUrl.hostname);
      if (!productionPointingToLocal) origin = configured.origin;
    } catch {
      // Use the callback's own origin if the configured URL is malformed.
    }
  }
  const { searchParams } = requestUrl;
  const code = searchParams.get("code");
  const requestedNext = searchParams.get("next") ?? "/dashboard";
  let next = "/dashboard";
  if (requestedNext.startsWith("/") && !requestedNext.startsWith("//")) {
    const target = new URL(requestedNext, origin);
    if (target.origin === origin) {
      next = `${target.pathname}${target.search}${target.hash}`;
    }
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  const failurePath =
    next === "/reset-password"
      ? "/forgot-password?error=reset_link_invalid"
      : "/login?error=auth_callback_failed";
  return NextResponse.redirect(new URL(failurePath, origin));
}
