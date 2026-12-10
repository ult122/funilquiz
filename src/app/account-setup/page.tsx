import Link from "next/link";

export default function AccountSetupPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f5f7] px-4 py-10">
      <section className="max-w-xl rounded-[24px] border border-amber-200 bg-white p-7 shadow-[0_20px_60px_-36px_rgba(20,20,25,0.28)] sm:p-9">
        <h1 className="text-xl font-semibold tracking-tight text-[#1d1d1f]">
          Atualização de contas necessária
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#6e6e73]">
          Para habilitar contas de administrador e cliente, aplique a migration
          <code className="mx-1 rounded-lg bg-[#f3f3f5] px-1.5 py-0.5 text-[#4f4f55]">
            supabase/migrations/006_account_roles.sql
          </code>
          no SQL Editor do seu projeto Supabase. Depois, entre novamente.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex rounded-xl bg-[#1d1d1f] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#000000]"
        >
          Tentar novamente
        </Link>
      </section>
    </main>
  );
}
