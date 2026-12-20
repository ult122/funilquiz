import * as React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, getDashboardData } from "@/lib/quiz/queries";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { getCurrentAccount } from "@/lib/auth/account";

async function DashboardContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const { kpis, quizzes } = await getDashboardData(user.id);
  const account = await getCurrentAccount();
  return <DashboardClient initialKpis={kpis} initialQuizzes={quizzes} isAdministrator={account.kind === "ready" && account.role === "administrator"} />;
}

export default function DashboardPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
          <div className="h-32 rounded-2xl bg-slate-200/70 animate-pulse" />
        </div>
      }
    >
      <DashboardContent />
    </React.Suspense>
  );
}
