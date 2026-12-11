"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [invalidLink, setInvalidLink] = React.useState(false);

  React.useEffect(() => {
    setInvalidLink(new URLSearchParams(window.location.search).get("error") === "reset_link_invalid");
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const callback = new URL("/api/auth/callback", window.location.origin);
      callback.searchParams.set("next", "/reset-password");
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: callback.toString() }
      );
      if (resetError) throw resetError;
      setSent(true);
    } catch {
      setError("NÃ£o foi possÃ­vel solicitar a redefiniÃ§Ã£o agora. Tente novamente em alguns minutos.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f5f7] px-4 py-12">
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-white/80 blur-[100px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-[#e6e9f0]/60 blur-[110px]" />
      <div className="glass-surface relative z-10 w-full max-w-md rounded-[30px] p-7 sm:p-9">
        <div className="mb-7 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-[#1d1d1f]">
            <span className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-[#1d1d1f] text-white"><Zap className="h-4 w-4" /></span>
            QuizPulse
          </Link>
          <h1 className="mt-6 text-[27px] font-semibold tracking-[-0.035em] text-[#1d1d1f]">Recuperar senha</h1>
          <p className="mt-2 text-sm leading-6 text-[#6e6e73]">Informe seu e-mail e enviaremos um link para criar uma nova senha.</p>
        </div>

        {error && <div role="alert" className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50 p-3.5 text-sm text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
        {invalidLink && <div role="status" className="mb-4 rounded-2xl border border-amber-100 bg-amber-50 p-3.5 text-sm text-amber-900">Esse link expirou ou jÃ¡ foi usado. Solicite um novo abaixo.</div>}

        {sent ? (
          <div role="status" className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5 text-sm leading-6 text-emerald-900">
            <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" /><p>Se houver uma conta associada a <strong>{email}</strong>, enviaremos as instruÃ§Ãµes. Confira sua caixa de entrada e a pasta de spam.</p></div>
            <Link href="/login" className="mt-4 inline-flex font-semibold text-[#1d1d1f] hover:underline">Voltar ao login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="recovery-email" className="mb-1.5 block text-[13px] font-medium text-[#4f4f55]">E-mail</label>
              <input id="recovery-email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@empresa.com" className="w-full rounded-xl border border-[#e5e5ea] bg-white px-3.5 py-3 text-sm text-[#1d1d1f] outline-none transition-[border-color,box-shadow] placeholder:text-[#a0aaa4] focus:border-[#a4a4aa] focus:ring-4 focus:ring-[#1d1d1f]/10" />
            </div>
            <Button type="submit" className="w-full" size="lg" loading={loading}>Enviar link de recuperação</Button>
            <p className="pt-2 text-center text-sm text-[#6e6e73]"><Link href="/login" className="font-semibold text-[#1d1d1f] hover:underline">Voltar ao login</Link></p>
          </form>
        )}
      </div>
    </div>
  );
}
