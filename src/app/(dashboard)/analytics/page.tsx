import * as React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, getDashboardData } from "@/lib/quiz/queries";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

async function AnalyticsContent() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const { kpis, quizzes } = await getDashboardData(user.id);
  return <DashboardClient initialKpis={kpis} initialQuizzes={quizzes} view="analytics" />;
}

export default function AnalyticsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
      }
    >
      <AnalyticsContent />
    </React.Suspense>
  );
}
