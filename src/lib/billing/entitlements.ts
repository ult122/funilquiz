import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlanFeatures, type PlanId } from "./plans";

export async function getAccountFeatures(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("plan, billing_status, admin_plan_override").eq("id", userId).maybeSingle();
  const plan = data?.admin_plan_override ?? (data?.billing_status === "authorized" ? data.plan : "free");
  return getPlanFeatures(plan);
}

export async function getQuizOwnerFeatures(quizId: string) {
  const admin = createAdminClient();
  const { data: quiz } = await admin.from("quizzes").select("user_id").eq("id", quizId).maybeSingle();
  if (!quiz) return getPlanFeatures("free");
  const { data: profile } = await admin.from("profiles").select("plan, billing_status, admin_plan_override").eq("id", quiz.user_id).maybeSingle();
  const plan = profile?.admin_plan_override ?? (profile?.billing_status === "authorized" ? profile.plan : "free");
  return getPlanFeatures(plan as PlanId);
}
