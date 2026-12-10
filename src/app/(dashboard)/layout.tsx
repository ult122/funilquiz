import * as React from "react";
import { redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/auth/account";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const account = await getCurrentAccount();
  if (account.kind === "unauthenticated") redirect("/login");
  if (account.kind === "unavailable") redirect("/account-setup");
  if (account.accountStatus === "suspended") redirect("/account-suspended");

  const { user } = account;
  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-[#f5f5f7]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-20%,rgba(255,255,255,0.96),transparent_58%)]"
      />
      <DashboardHeader
        userEmail={user.email ?? ""}
        userName={account.fullName}
        accountRole={account.role}
      />
      <main className="relative flex-1">{children}</main>
    </div>
  );
}

export default function DashboardLayout({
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
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </React.Suspense>
  );
}
