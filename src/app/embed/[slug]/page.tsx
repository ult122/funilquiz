import * as React from "react";
import { notFound } from "next/navigation";
import { getPublishedQuizBySlug } from "@/lib/quiz/publicLoader";
import { QuizPlayer } from "@/components/player/QuizPlayer";

async function EmbedQuizContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { snapshot } = await getPublishedQuizBySlug(slug);

  if (!snapshot) {
    notFound();
  }

  return <QuizPlayer snapshot={snapshot} isEmbed />;
}

export default function EmbedQuizPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-transparent">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
        </div>
      }
    >
      <EmbedQuizContent params={params} />
    </React.Suspense>
  );
}
