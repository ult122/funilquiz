import Link from "next/link";

export default function AccountSetupPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <section className="max-w-xl rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">
          Atualização de contas necessária
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Para habilitar contas de administrador e cliente, aplique a migration
          <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5">
            supabase/migrations/006_account_roles.sql
          </code>
          no SQL Editor do seu projeto Supabase. Depois, entre novamente.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Tentar novamente
        </Link>
      </section>
    </main>
  );
}
