import * as React from "react";
import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser, getQuizWithQuestions } from "@/lib/quiz/queries";
import { QuizEditor } from "@/components/editor/QuizEditor";

async function EditQuizContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const data = await getQuizWithQuestions(id, user.id);
  if (!data) {
    notFound();
  }

  return (
    <QuizEditor
      initialQuiz={data.quiz}
      initialQuestions={data.questions}
    />
  );
}

export default function EditQuizPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
        </div>
      }
    >
      <EditQuizContent params={params} />
    </React.Suspense>
  );
}
