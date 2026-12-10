import * as React from "react";
import { redirect } from "next/navigation";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { getCurrentAccount } from "@/lib/auth/account";

async function AdminShell({ children }: { children: React.ReactNode }) {
  const account = await getCurrentAccount();
  if (account.kind === "unauthenticated") redirect("/login");
  if (account.kind === "unavailable") redirect("/account-setup");
  if (account.accountStatus === "suspended") redirect("/account-suspended");
  if (account.role !== "administrator") redirect("/dashboard");

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f5f7]">
      <DashboardHeader
        userEmail={account.user.email ?? ""}
        userName={account.fullName}
        accountRole={account.role}
      />
      <main className="flex-1">{children}</main>
    </div>
  );
}

export default function AdministratorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f5f5f7]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1d1d1f] border-t-transparent" />
        </div>
      }
    >
      <AdminShell>{children}</AdminShell>
    </React.Suspense>
  );
}
