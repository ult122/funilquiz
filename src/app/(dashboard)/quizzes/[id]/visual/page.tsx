import * as React from "react";
import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser, getQuizWithQuestions } from "@/lib/quiz/queries";
import { VisualQuizEditor } from "@/components/editor/VisualQuizEditor";

export default async function VisualQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const data = await getQuizWithQuestions(id, user.id);
  if (!data) notFound();

  return <VisualQuizEditor initialQuiz={data.quiz} questionCount={data.questions.length} />;
}
