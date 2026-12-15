"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { AccountRole } from "@/lib/auth/roles";
import { Button } from "@/components/ui/Button";
import { BrandLogo } from "@/components/branding/BrandLogo";

export function DashboardHeader({
  userEmail,
  userName,
  accountRole,
}: {
  userEmail: string;
  userName?: string | null;
  accountRole?: AccountRole;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = React.useState(false);
  const userInitial =
    (userName || userEmail).trim().charAt(0).toUpperCase() || "Q";
  const quizActive = pathname === "/dashboard" || pathname.startsWith("/quizzes/");
  const dashboardActive = pathname === "/analytics";

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="glass-toolbar sticky top-0 z-30 border-x-0 border-t-0 border-b-black/[0.06] shadow-[0_1px_0_rgba(20,20,25,0.02)]">
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-5 sm:gap-8">
          <BrandLogo href="/dashboard" className="text-[17px]" />
          <nav className="hidden items-center gap-1 rounded-full border border-black/[0.045] bg-black/[0.025] p-1 sm:flex">
            <Link
              href="/dashboard"
              aria-current={quizActive ? "page" : undefined}
              className={`rounded-xl px-3.5 py-2 text-[13px] font-medium transition-colors ${
                quizActive
                  ? "bg-white text-[#1d1d1f] shadow-[0_2px_8px_rgba(20,20,25,0.08)]"
                    : "text-[#6e6e73] hover:text-[#1d1d1f]"
              }`}
            >
              Meu Quiz
            </Link>
            <Link
              href="/analytics"
              aria-current={dashboardActive ? "page" : undefined}
              className={`rounded-xl px-3.5 py-2 text-[13px] font-medium transition-colors ${
                dashboardActive
                  ? "bg-white text-[#1d1d1f] shadow-[0_2px_8px_rgba(20,20,25,0.08)]"
                  : "text-[#6e6e73] hover:text-[#1d1d1f]"
              }`}
            >
              Dashboard
            </Link>
            {accountRole === "administrator" && (
              <Link
                href="/admin"
                aria-current={pathname === "/admin" ? "page" : undefined}
                className={`rounded-xl px-3.5 py-2 text-[13px] font-medium transition-colors ${
                  pathname === "/admin"
                    ? "bg-white text-[#1d1d1f] shadow-[0_2px_8px_rgba(20,20,25,0.08)]"
                    : "text-[#6e6e73] hover:text-[#1d1d1f]"
                }`}
              >
                Administração
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {accountRole === "administrator" && (
            <Link
              href="/admin"
              className="rounded-full px-3 py-1.5 text-sm font-medium text-[#45454b] hover:bg-black/[0.045] sm:hidden"
            >
              Admin
            </Link>
          )}
          <div className="hidden items-center gap-2.5 border-l border-black/[0.07] pl-4 sm:flex">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.05] bg-white/80 text-[13px] font-semibold text-[#45454b] shadow-sm">
              {userInitial}
            </span>
            <div className="max-w-48 text-right">
              <p className="truncate text-[13px] font-semibold leading-4 text-[#252529]">
                {userName || "Criador"}
              </p>
              <p className="mt-0.5 truncate text-[11px] leading-4 text-[#85858b]">
                {userEmail}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            loading={signingOut}
            title="Sair da conta"
            aria-label="Sair da conta"
            className="rounded-full text-[#6e6e73]"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sair</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
