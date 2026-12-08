"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { AccountRole } from "@/lib/auth/roles";
import { Button } from "@/components/ui/Button";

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
  const [signingOut, setSigningOut] = React.useState(false);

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
    <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-bold text-slate-900 text-lg"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Zap className="h-4 w-4" />
            </span>
            QuizPulse
          </Link>
          <nav className="hidden sm:flex items-center gap-1">
            <Link
              href="/dashboard"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Meus Quizzes
            </Link>
            {accountRole === "administrator" && (
              <Link
                href="/admin"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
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
              className="rounded-lg px-2 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50 sm:hidden"
            >
              Admin
            </Link>
          )}
          <div className="hidden sm:block text-right">
            <p className="text-sm font-medium text-slate-900 leading-none">
              {userName || "Criador"}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{userEmail}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            loading={signingOut}
            title="Sair da conta"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sair</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
