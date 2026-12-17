import * as React from "react";
import { notFound, redirect } from "next/navigation";
import { getAuthenticatedUser, getQuizWithQuestions } from "@/lib/quiz/queries";
import { getQuizOwnerFeatures } from "@/lib/billing/entitlements";
import { VisualQuizEditor } from "@/components/editor/VisualQuizEditor";

export default async function VisualQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const data = await getQuizWithQuestions(id, user.id);
  if (!data) notFound();
  const ownerFeatures = await getQuizOwnerFeatures(id);

  return <VisualQuizEditor initialQuiz={data.quiz} initialQuestions={data.questions} canUseTracking={ownerFeatures.trackingPixels} canManageDomain={data.quiz.user_id === user.id} />;
}
