export type PlanId = "free" | "pro" | "business";

export const PLAN_CATALOG: Record<PlanId, {
  name: string;
  monthlyPrice: number;
  responseLimit: number | null;
  quizLimit: number | null;
  customDomain: boolean;
  trackingPixels: boolean;
  partialResponses: boolean;
  sharedEditing: boolean;
}> = {
  free: {
    name: "Free",
    monthlyPrice: 0,
    responseLimit: 100,
    quizLimit: 1,
    customDomain: false,
    trackingPixels: false,
    partialResponses: false,
    sharedEditing: false,
  },
  pro: {
    name: "Pro",
    monthlyPrice: 49.99,
    responseLimit: 1000,
    quizLimit: null,
    customDomain: true,
    trackingPixels: true,
    partialResponses: true,
    sharedEditing: false,
  },
  business: {
    name: "Business",
    monthlyPrice: 99.99,
    responseLimit: null,
    quizLimit: null,
    customDomain: true,
    trackingPixels: true,
    partialResponses: true,
    sharedEditing: true,
  },
};

export function normalizePlan(value: string | null | undefined): PlanId {
  return value === "pro" || value === "business" ? value : "free";
}

export function getPlanFeatures(value: string | null | undefined) {
  const plan = normalizePlan(value);
  return { id: plan, ...PLAN_CATALOG[plan] };
}

export function formatPlanPrice(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(value);
}
