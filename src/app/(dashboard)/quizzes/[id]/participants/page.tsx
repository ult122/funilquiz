import * as React from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser } from "@/lib/quiz/queries";
import { ParticipantsClient } from "@/components/participants/ParticipantsClient";
import type { QuizSessionRecord } from "@/lib/quiz/types";
import { getQuizOwnerFeatures } from "@/lib/billing/entitlements";

async function ParticipantsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data: quiz } = await supabase
    .from("quizzes")
    .select("id, title, slug, inactivity_timeout_minutes")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!quiz) {
    notFound();
  }

  try {
    await supabase.rpc("mark_abandoned_sessions_for_owner", { p_quiz_id: id });
  } catch {
    // Segue normalmente se RPC não existir
  }

  const features = await getQuizOwnerFeatures(id);
  let sessionQuery = supabase
    .from("quiz_sessions")
    .select("*, quiz_answers(*)")
    .eq("quiz_id", id)
    .order("last_activity_at", { ascending: false });
  if (!features.partialResponses) sessionQuery = sessionQuery.eq("status", "completed");
  const { data: sessionRows } = await sessionQuery;

  const sessions: QuizSessionRecord[] = (sessionRows ?? []).map((s) => ({
    ...s,
    answers: s.quiz_answers ?? [],
  }));

  return <ParticipantsClient quiz={quiz} initialSessions={sessions} />;
}

export default function ParticipantsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
          <div className="h-40 rounded-2xl bg-slate-200/70 animate-pulse" />
        </div>
      }
    >
      <ParticipantsContent params={params} />
    </React.Suspense>
  );
}
