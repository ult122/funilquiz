import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/branding/BrandLogo";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidMcpResource } from "@/lib/mcp/oauth";

type Search = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function AuthorizeFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f5f7] px-4 py-10">
      <section className="w-full max-w-md animate-pulse rounded-3xl border border-[#e5e5ea] bg-white p-6 shadow-sm sm:p-8">
        <div className="h-6 w-36 rounded bg-slate-100" />
        <div className="mt-7 h-8 w-56 rounded bg-slate-100" />
        <div className="mt-3 h-16 rounded-xl bg-slate-50" />
      </section>
    </main>
  );
}

async function McpAuthorizeContent({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const clientId = first(params.client_id) ?? "";
  const redirectUri = first(params.redirect_uri) ?? "";
  const state = first(params.state) ?? "";
  const challenge = first(params.code_challenge) ?? "";
  const challengeMethod = first(params.code_challenge_method) ?? "";
  const resource = first(params.resource) ?? "";
  const scope = first(params.scope) ?? "quiz:read quiz:write";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const currentQuery = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") currentQuery.set(key, value);
    else if (Array.isArray(value)) for (const item of value) currentQuery.append(key, item);
  }
  if (!user) redirect(`/login?redirectTo=${encodeURIComponent(`/oauth/authorize?${currentQuery.toString()}`)}`);

  const admin = createAdminClient();
  const { data: client } = await admin.from("mcp_oauth_clients").select("client_name, redirect_uris").eq("client_id", clientId).maybeSingle();
  const quizId = (() => {
    try { return new URL(resource).pathname.split("/").at(-1) ?? ""; } catch { return ""; }
  })();
  const { data: quiz } = user && quizId
    ? await admin.from("quizzes").select("id").eq("id", quizId).eq("user_id", user.id).eq("status", "draft").maybeSingle()
    : { data: null };
  const isValid = Boolean(
    user && client && quiz && client.redirect_uris.includes(redirectUri) && state &&
    /^[A-Za-z0-9_-]{43,128}$/.test(challenge) && challengeMethod === "S256" &&
    isValidMcpResource(resource) &&
    scope.split(/\s+/).every((item) => ["quiz:read", "quiz:write"].includes(item))
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f5f7] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-[#e5e5ea] bg-white p-6 shadow-sm sm:p-8">
        <BrandLogo className="text-[17px] tracking-tight" />
        <h1 className="mt-7 text-2xl font-semibold tracking-tight text-slate-900">Conectar sua IA</h1>
        {isValid ? (
          <>
            <p className="mt-2 text-sm leading-6 text-slate-600"><strong>{client?.client_name}</strong> quer acessar o Quiz Construtor com a sua conta.</p>
            <div className="mt-5 rounded-2xl bg-violet-50 p-4 text-sm text-violet-950">
              <p className="font-semibold">A IA poderá:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5">
                {scope.includes("quiz:read") && <li>Ler os detalhes e opções de design do quiz.</li>}
                {scope.includes("quiz:write") && <li>Organizar perguntas, imagens e visual no rascunho selecionado.</li>}
              </ul>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">O quiz permanece como rascunho. Você revisa e publica pelo construtor.</p>
            <form action="/api/oauth/authorize" method="post" className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {Object.entries({ client_id: clientId, redirect_uri: redirectUri, state, code_challenge: challenge, code_challenge_method: challengeMethod, resource, scope }).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
              <button type="submit" name="decision" value="deny" className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button type="submit" name="decision" value="allow" className="min-h-11 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700">Autorizar acesso</button>
            </form>
          </>
        ) : (
          <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">A solicitação de conexão é inválida ou expirou. Volte à sua IA e tente conectar novamente.</p>
        )}
      </section>
    </main>
  );
}

export default function McpAuthorizePage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<AuthorizeFallback />}>
      <McpAuthorizeContent searchParams={searchParams} />
    </Suspense>
  );
}
