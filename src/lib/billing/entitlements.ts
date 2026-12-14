import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlanFeatures, type PlanId } from "./plans";

export async function getAccountFeatures(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("plan, billing_status").eq("id", userId).maybeSingle();
  const plan = data && (data.plan === "free" || data.billing_status === "authorized") ? data.plan : "free";
  return getPlanFeatures(plan);
}

export async function getQuizOwnerFeatures(quizId: string) {
  const admin = createAdminClient();
  const { data: quiz } = await admin.from("quizzes").select("user_id").eq("id", quizId).maybeSingle();
  if (!quiz) return getPlanFeatures("free");
  const { data: profile } = await admin.from("profiles").select("plan, billing_status").eq("id", quiz.user_id).maybeSingle();
  const plan = profile && (profile.plan === "free" || profile.billing_status === "authorized") ? profile.plan : "free";
  return getPlanFeatures(plan as PlanId);
}
