export type AccountRole = "customer" | "administrator";
export type AccountStatus = "active" | "suspended";

export function isConfiguredAdministrator(
  email: string | null | undefined,
  emailConfirmedAt?: string | null
) {
  if (!email || !emailConfirmedAt) return false;
  const configuredEmails = (process.env.PLATFORM_ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return configuredEmails.includes(email.trim().toLowerCase());
}

export function resolveAccountRole(
  profileRole: string | null | undefined,
  email: string | null | undefined,
  emailConfirmedAt?: string | null
): AccountRole {
  if (
    profileRole === "administrator" ||
    isConfiguredAdministrator(email, emailConfirmedAt)
  ) {
    return "administrator";
  }
  return "customer";
}
