import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdministratorAccess } from "@/lib/auth/account";
import { getPlatformAccountsPage } from "@/lib/admin/accounts";

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

export async function GET(request: Request) {
  const access = await getAdministratorAccess();
  if (access.kind === "denied") {
    return NextResponse.json(
      { error: access.message },
      { status: access.status }
    );
  }

  const url = new URL(request.url);
  const parsedPage = paginationSchema.safeParse({
    page: url.searchParams.get("page") ?? 1,
  });
  if (!parsedPage.success) {
    return NextResponse.json({ error: "Página inválida." }, { status: 400 });
  }

  const result = await getPlatformAccountsPage(parsedPage.data.page);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({
    accounts: result.accounts,
    page: parsedPage.data.page,
    hasMore: result.hasMore,
  });
}
