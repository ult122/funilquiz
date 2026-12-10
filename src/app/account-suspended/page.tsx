export default function AccountSuspendedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f5f7] px-4 py-10">
      <section className="max-w-lg rounded-[24px] border border-rose-100 bg-white p-7 shadow-[0_20px_60px_-36px_rgba(20,20,25,0.28)] sm:p-9">
        <h1 className="text-xl font-semibold tracking-tight text-[#1d1d1f]">
          Conta suspensa
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#6e6e73]">
          O acesso a esta conta foi suspenso. Entre em contato com o suporte da
          plataforma para obter ajuda.
        </p>
      </section>
    </main>
  );
}
