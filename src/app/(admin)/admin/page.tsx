import { redirect } from "next/navigation";
import { AdminAccountsClient } from "@/components/admin/AdminAccountsClient";
import { getAdministratorAccess } from "@/lib/auth/account";
import { getPlatformAccountsPage } from "@/lib/admin/accounts";

export default async function AdministratorPage() {
  const access = await getAdministratorAccess();
  if (access.kind === "denied") {
    if (access.status === 401) redirect("/login");
    if (access.status === 403) redirect("/dashboard");
    redirect("/account-setup");
  }

  const initialPage = await getPlatformAccountsPage(1);
  if (!initialPage.ok) {
    throw new Error(initialPage.error);
  }
  return (
    <AdminAccountsClient
      initialAccounts={initialPage.accounts}
      initialHasMore={initialPage.hasMore}
    />
  );
}
