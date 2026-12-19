// GradBuddy Plan API integration.
//
// Knapsack Campus sends a complete Person with `fill_defaults: false`, so
// nothing is estimated by the service: every cost, contribution, loan offer
// and salary figure is the Nigerian student's own numbers. The API still
// requires a valid US college/major/state to identify the plan, so we send a
// fixed "carrier" identity and override every economic field. Money is sent
// The API's internal loan caps are dollar-scale (a private-loan plan above
// roughly 100k units comes back unfunded — verified live 19 Dec 2026), so
// amounts are sent in hundreds of naira and results scaled back x100. The
// optimizer's maths is otherwise unit-agnostic.
//
// API docs: https://plan.gradbuddy.io/openapi.yaml (no API key needed).

export const CARRIER = {
  college: 174066, // University of Minnesota-Twin Cities (identity only)
  major: "Economics",
  degree_type: "bachelors",
  state: "MN",
  housing: "off_campus_not_with_family",
};

export const NAIRA_SCALE = 0.01; // send hundreds of naira, see header note
const money = (v) => Math.round(num(v) * NAIRA_SCALE * 100) / 100;
const unmoney = (v) => (Number(v) || 0) / NAIRA_SCALE;

const num = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

/**
 * Map Knapsack Campus form input (annual naira amounts) to a GradBuddy
 * `POST /v1/plan` request body.
 */
export function buildPlanRequest(input) {
  const loanOffers = [];
  if (input.nelfund?.enabled) {
    // NELFUND student loans are interest-free; repayment is modelled as a
    // long zero-rate term. The student can edit rate/term to match the
    // offer actually available to them.
    loanOffers.push({
      provider_name: "NELFUND (modelled)",
      rate: num(input.nelfund.rate, 0),
      term_years: Math.min(30, Math.max(1, Math.round(num(input.nelfund.termYears, 15)) || 15)),
    });
  }
  if (input.cooperative?.enabled) {
    loanOffers.push({
      provider_name: input.cooperative.name?.trim() || "Cooperative loan",
      rate: num(input.cooperative.rate, 0.1),
      term_years: Math.min(30, Math.max(1, Math.round(num(input.cooperative.termYears, 5)) || 5)),
    });
  }

  const scholarships = (input.scholarships ?? [])
    .filter((s) => s && s.name?.trim() && num(s.amount) > 0)
    .slice(0, 20)
    .map((s) => ({
      name: s.name.trim(),
      amount: money(s.amount),
      is_recurring: s.isRecurring !== false,
    }));

  return {
    fill_defaults: false,
    person: {
      ...CARRIER,
      starting_income: money(input.startingIncome),
      graduation_time: Math.min(6, Math.max(1, Math.round(num(input.years, 4)) || 4)),
      tuition: money(input.fees),
      room_and_board: money(num(input.accommodation) + num(input.feeding)),
      other_expenses: money(num(input.transport) + num(input.data) + num(input.materials)),
      tuition_increase_rate: num(input.costIncreaseRate, 0.05),
      scholarships,
      parent_contribution: money(input.familyContribution),
      student_employment_contribution: money(input.sideIncome),
      income_appreciation: num(input.incomeGrowthRate, 0.05),
      max_dti: Math.min(1, Math.max(0.01, num(input.maxDti, 0.15) || 0.15)),
      subsidized_loan_eligible: false,
      show_federal_loans: false,
      show_private_loans: loanOffers.length > 0,
      federal_repayment_plan: "standard",
      federal_subsidized_rate: 0,
      federal_unsubsidized_rate: 0,
      loan_offers: loanOffers,
      preexisting_debt: [],
      minimum_payment_only: false,
      show_parent_plus: false,
      parent_plus_rate: 0,
    },
  };
}

/** Reduce a Plan API response to the figures the UI renders. */
export function summarizePlan(response) {
  if (!response || typeof response !== "object") {
    throw new Error("Empty response from GradBuddy Plan API");
  }
  const headline = response.headline ?? {};
  const explanation = response.explanation ?? {};
  const strategy = Object.values(response.result?.borrowing_strategy ?? {})
    .sort((a, b) => a.year - b.year || b.amount - a.amount)
    .map((row) => ({ year: row.year + 1, source: row.source, amount: unmoney(row.amount) }));

  return {
    kind: explanation.kind ?? headline.kind ?? "unknown",
    totalBorrowed: unmoney(headline.total_borrowed ?? response.result?.total_borrowed ?? 0),
    monthlyPayment: unmoney(headline.monthly_payment ?? 0),
    incomeSharePct: headline.income_share_pct ?? null,
    repaymentMonths: headline.repayment_months ?? null,
    borrowedByYear: (headline.breakdown?.borrowed_by_year ?? []).map(unmoney),
    totalRepaid: unmoney(headline.breakdown?.repaid ?? response.result?.total_cost ?? 0),
    interestAfterGrad: unmoney(headline.breakdown?.interest_after_grad ?? 0),
    strategy,
    explanation: {
      title: explanation.title ?? "",
      lead: explanation.lead ?? "",
      details: explanation.details ?? [],
      fixes: (explanation.fixes ?? []).map((f) =>
        typeof f === "string" ? f : [f.title, f.body, f.amount].filter(Boolean).join(" — ")
      ),
    },
    shareUrl: response.link?.url ?? null,
  };
}

/** Call the plan endpoint through our same-origin proxy (sets User-Agent). */
export async function fetchPlan(input, { endpoint = "/api/plan", fetchImpl = fetch } = {}) {
  const res = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(buildPlanRequest(input)),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = body.error ?? `GradBuddy Plan API returned ${res.status}`;
    throw new Error(body.field ? `${detail} (field: ${body.field})` : detail);
  }
  return summarizePlan(body);
}
