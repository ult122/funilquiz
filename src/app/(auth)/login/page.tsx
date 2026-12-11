"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Zap, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";
  const passwordReset = searchParams.get("passwordReset") === "1";

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(() =>
    searchParams.get("error") === "auth_callback_failed"
      ? "NÃ£o foi possÃ­vel concluir a autenticaÃ§Ã£o. Tente novamente."
      : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Não foi possível entrar na conta.");
        return;
      }

      let safeRedirect = "/dashboard";
      try {
        const target = new URL(redirectTo, window.location.origin);
        if (target.origin === window.location.origin) {
          safeRedirect = `${target.pathname}${target.search}${target.hash}`;
        }
      } catch {
        // Keep the internal dashboard as the safe fallback.
      }
      window.location.assign(safeRedirect);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (
        msg.toLowerCase().includes("failed to fetch") ||
        process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("seu-projeto.supabase.co")
      ) {
        setError(
          "Não foi possível conectar ao Supabase. Verifique se você substituiu os valores de exemplo no arquivo .env.local (ou .env) pelas chaves reais do seu projeto e reiniciou o servidor (npm.cmd run dev)."
        );
      } else {
        setError(
          msg || "Não foi possível conectar ao serviço de autenticação."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-surface relative w-full max-w-md rounded-[30px] p-7 sm:p-9">
      <div className="mb-6 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-[#1d1d1f]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-[#1d1d1f] text-white shadow-[0_5px_12px_rgba(0,0,0,0.2)]">
            <Zap className="h-4 w-4" />
          </span>
          QuizPulse
        </Link>
        <h1 className="mt-6 text-[27px] font-semibold tracking-[-0.035em] text-[#1d1d1f]">Entrar na conta</h1>
        <p className="mt-2 text-sm leading-6 text-[#6e6e73]">
          Gerencie seus quizzes e acompanhe seus leads em tempo real.
        </p>
      </div>

      {passwordReset && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          <span className="font-medium">Senha alterada. Entre com sua nova senha.</span>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50 p-3.5 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-[13px] font-medium text-[#4f4f55]"
          >
            E-mail
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@empresa.com"
            className="w-full rounded-xl border border-[#e5e5ea] bg-[#ffffff] px-3.5 py-3 text-sm text-[#1d1d1f] outline-none transition-[border-color,box-shadow] placeholder:text-[#a0aaa4] focus:border-[#a4a4aa] focus:ring-4 focus:ring-[#1d1d1f]/10"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-[13px] font-medium text-[#4f4f55]"
          >
            Senha
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Sua senha"
            className="w-full rounded-xl border border-[#e5e5ea] bg-[#ffffff] px-3.5 py-3 text-sm text-[#1d1d1f] outline-none transition-[border-color,box-shadow] placeholder:text-[#a0aaa4] focus:border-[#a4a4aa] focus:ring-4 focus:ring-[#1d1d1f]/10"
          />
          <div className="mt-2 text-right">
            <Link href="/forgot-password" className="text-xs font-medium text-[#66666c] hover:text-[#1d1d1f]">
              Esqueceu sua senha?
            </Link>
          </div>
        </div>

        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Entrar
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-[#8a8a90]">
        <span className="h-px flex-1 bg-[#e8e8ec]" />
        ou
        <span className="h-px flex-1 bg-[#e8e8ec]" />
      </div>
      <GoogleSignInButton next={redirectTo} />

      <p className="mt-7 text-center text-sm text-[#6e6e73]">
        Ainda não tem conta?{" "}
        <Link
          href="/register"
          className="font-semibold text-[#1d1d1f] transition-colors hover:text-[#000000]"
        >
          Criar conta grátis
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f5f7] px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-white/80 blur-[100px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-[#e6e9f0]/60 blur-[110px]"
      />
      <React.Suspense
        fallback={
          <div className="h-96 w-full max-w-md animate-pulse rounded-[28px] border border-[#e5e5ea] bg-white" />
        }
      >
        <div className="relative z-10 flex w-full items-center justify-center">
          <LoginForm />
        </div>
      </React.Suspense>
    </div>
  );
}
