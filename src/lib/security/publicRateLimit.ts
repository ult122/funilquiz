import "server-only";
import { createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

type RateLimitResult = { allowed: true } | { allowed: false; unavailable?: true };

export async function consumePublicRateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds = 60
): Promise<RateLimitResult> {
  const secret = process.env.RATE_LIMIT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return { allowed: false, unavailable: true };

  const forwarded = request.headers.get("x-vercel-forwarded-for")
    ?? request.headers.get("x-real-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim()
    ?? "unknown";
  const keyHash = createHmac("sha256", secret)
    .update(`${scope}:${forwarded}`)
    .digest("hex");
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("consume_public_api_rate_limit", {
    p_key_hash: keyHash,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  if (error || typeof data !== "boolean") return { allowed: false, unavailable: true };
  return { allowed: data };
}
