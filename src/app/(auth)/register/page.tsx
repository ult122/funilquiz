"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Zap, AlertCircle, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = React.useState<string | null>(
    null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setVerificationEmail(null);

    if (password.length < 6) {
      setError("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
          emailRedirectTo: new URL(
            "/api/auth/callback",
            process.env.NEXT_PUBLIC_APP_URL || window.location.origin
          ).toString(),
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.push("/dashboard");
        router.refresh();
        return;
      }

      setVerificationEmail(email.trim());
      setPassword("");
      setFullName("");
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
          msg || "Erro ao criar conta. Verifique a configuração do Supabase."
        );
      }
    } finally {
      setLoading(false);
    }
  }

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
      <div className="glass-surface relative z-10 w-full max-w-md rounded-[30px] p-7 sm:p-9">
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
          <h1 className="mt-6 text-[27px] font-semibold tracking-[-0.035em] text-[#1d1d1f]">
            {verificationEmail ? "Confirme seu e-mail" : "Criar conta"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#6e6e73]">
            {verificationEmail
              ? "Seu cadastro está quase pronto."
              : "Comece a criar e publicar quizzes em minutos."}
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50 p-3.5 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {verificationEmail ? (
          <div
            aria-live="polite"
            className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5 text-emerald-900"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <h2 className="font-semibold">Verifique sua caixa de entrada</h2>
                <p className="mt-2 text-sm leading-6">
                  O cadastro foi iniciado. Para liberar o acesso, clique no link
                  de confirmação enviado para{" "}
                  <strong>{verificationEmail}</strong>. Depois, você será
                  direcionado ao dashboard. Se não encontrar a mensagem,
                  confira a pasta de spam.
                </p>
                <Link
                  href="/login"
                  className="mt-4 inline-flex rounded-xl bg-[#1d1d1f] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#000000]"
                >
                  Já confirmei — ir para login
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="fullName"
                  className="mb-1.5 block text-[13px] font-medium text-[#4f4f55]"
                >
                  Seu nome
                </label>
                <input
                  id="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Maria Silva"
                  className="w-full rounded-xl border border-[#e5e5ea] bg-[#ffffff] px-3.5 py-3 text-sm text-[#1d1d1f] outline-none transition-[border-color,box-shadow] placeholder:text-[#a0aaa4] focus:border-[#a4a4aa] focus:ring-4 focus:ring-[#1d1d1f]/10"
                />
              </div>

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
                  placeholder="maria@empresa.com"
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
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-xl border border-[#e5e5ea] bg-[#ffffff] px-3.5 py-3 text-sm text-[#1d1d1f] outline-none transition-[border-color,box-shadow] placeholder:text-[#a0aaa4] focus:border-[#a4a4aa] focus:ring-4 focus:ring-[#1d1d1f]/10"
                />
              </div>

              <Button type="submit" className="w-full" size="lg" loading={loading}>
                Criar conta
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-[#8a8a90]">
              <span className="h-px flex-1 bg-[#e8e8ec]" />
              ou
              <span className="h-px flex-1 bg-[#e8e8ec]" />
            </div>
            <GoogleSignInButton />

            <p className="mt-7 text-center text-sm text-[#6e6e73]">
              Já possui conta?{" "}
              <Link
                href="/login"
                className="font-semibold text-[#1d1d1f] transition-colors hover:text-[#000000]"
              >
                Entrar
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
