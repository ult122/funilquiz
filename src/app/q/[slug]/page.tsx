import * as React from "react";
import { notFound } from "next/navigation";
import { getPublishedQuizBySlug } from "@/lib/quiz/publicLoader";
import { QuizPlayer } from "@/components/player/QuizPlayer";

async function PublicQuizContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const preview = query.preview === "1";

  const { snapshot, isPreview } = await getPublishedQuizBySlug(slug, {
    preview,
  });

  if (!snapshot) {
    notFound();
  }

  return <QuizPlayer snapshot={snapshot} isPreview={isPreview} />;
}

export default function PublicQuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
        </div>
      }
    >
      <PublicQuizContent params={params} searchParams={searchParams} />
    </React.Suspense>
  );
}
