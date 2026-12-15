import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import { Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { McpConnectionClient } from "@/components/dashboard/McpConnectionClient";

export default async function AiQuizConnectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: quiz } = await supabase.from("quizzes").select("id, title, status").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!quiz) notFound();
  if (quiz.status !== "draft") redirect(`/quizzes/${quiz.id}/edit`);

  const headersList = await headers();
  const host = headersList.get("x-forwarded-host") ?? headersList.get("host") ?? "localhost:3000";
  const protocol = headersList.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const appOrigin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || `${protocol}://${host}`;
  const mcpUrl = `${appOrigin}/api/mcp/${quiz.id}`;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <a href="/dashboard" className="text-sm font-medium text-slate-500 hover:text-slate-900">← Voltar ao painel</a>
          <p className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-800"><Sparkles className="h-3.5 w-3.5" /> Quiz com IA</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">Conecte sua IA ao quiz</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">O rascunho <strong>{quiz.title}</strong> está pronto. Conecte uma IA compatível com MCP para ela organizar suas perguntas e imagens e aplicar o design.</p>
        </div>
        <Link href={`/quizzes/${quiz.id}/edit`} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Abrir editor</Link>
      </div>
      <McpConnectionClient quizId={quiz.id} mcpUrl={mcpUrl} />
    </main>
  );
}
