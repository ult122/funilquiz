"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [checking, setChecking] = React.useState(true);
  const [hasSession, setHasSession] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [confirmation, setConfirmation] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    createClient().auth.getSession().then(({ data }) => {
      if (active) {
        setHasSession(Boolean(data.session));
        setChecking(false);
      }
    });
    return () => { active = false; };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("A nova senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirmation) {
      setError("As senhas nÃ£o coincidem.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
      setLoading(false);
      return;
    }

    await supabase.auth.signOut();
    router.replace("/login?passwordReset=1");
    router.refresh();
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
          <h1 className="mt-6 text-[27px] font-semibold tracking-[-0.035em] text-[#1d1d1f]">Criar nova senha</h1>
          <p className="mt-2 text-sm leading-6 text-[#6e6e73]">Escolha uma senha segura para voltar à sua conta.</p>
        </div>

        {error && <div role="alert" className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50 p-3.5 text-sm text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}

        {checking ? (
          <div className="h-40 animate-pulse rounded-2xl bg-white/70" aria-label="Validando link" />
        ) : hasSession ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-[13px] font-medium text-[#4f4f55]">Nova senha</label>
              <input id="new-password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-xl border border-[#e5e5ea] bg-white px-3.5 py-3 text-sm text-[#1d1d1f] outline-none transition-[border-color,box-shadow] focus:border-[#a4a4aa] focus:ring-4 focus:ring-[#1d1d1f]/10" />
            </div>
            <div>
              <label htmlFor="confirm-password" className="mb-1.5 block text-[13px] font-medium text-[#4f4f55]">Confirme a nova senha</label>
              <input id="confirm-password" type="password" required minLength={8} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="w-full rounded-xl border border-[#e5e5ea] bg-white px-3.5 py-3 text-sm text-[#1d1d1f] outline-none transition-[border-color,box-shadow] focus:border-[#a4a4aa] focus:ring-4 focus:ring-[#1d1d1f]/10" />
            </div>
            <Button type="submit" className="w-full" size="lg" loading={loading}>Salvar nova senha</Button>
          </form>
        ) : (
          <div role="status" className="rounded-2xl border border-amber-100 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
            <div className="flex items-start gap-3"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /><p>Este link expirou ou jÃ¡ foi utilizado. Solicite outro para redefinir sua senha.</p></div>
            <Link href="/forgot-password" className="mt-4 inline-flex font-semibold text-[#1d1d1f] hover:underline">Solicitar novo link</Link>
          </div>
        )}

        {!checking && hasSession && <p className="mt-5 flex items-center justify-center gap-2 text-xs text-[#77777d]"><CheckCircle2 className="h-4 w-4" />O link de recuperação foi validado.</p>}
      </div>
    </div>
  );
}
