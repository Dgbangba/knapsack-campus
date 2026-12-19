import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlanRequest, summarizePlan } from "../src/gradbuddy.js";

const INPUT = {
  fees: 180000,
  accommodation: 120000,
  feeding: 360000,
  transport: 90000,
  data: 60000,
  materials: 50000,
  familyContribution: 300000,
  sideIncome: 120000,
  scholarships: [{ name: "State bursary", amount: 50000, isRecurring: true }],
  startingIncome: 1800000,
  years: 4,
  nelfund: { enabled: true, rate: 0, termYears: 15 },
  cooperative: { enabled: false },
};

test("payload is a complete Person with Nigerian numbers, nothing estimated", () => {
  const body = buildPlanRequest(INPUT);
  assert.equal(body.fill_defaults, false);
  assert.equal(body.person.tuition, 1800); // hundreds of naira, see NAIRA_SCALE
  assert.equal(body.person.room_and_board, 4800);
  assert.equal(body.person.other_expenses, 2000);
  assert.equal(body.person.parent_contribution, 3000);
  assert.equal(body.person.show_federal_loans, false);
  assert.deepEqual(body.person.loan_offers, [
    { provider_name: "NELFUND (modelled)", rate: 0, term_years: 15 },
  ]);
  assert.equal("family_income" in body.person, false);
});

test("summary extracts headline figures and per-year borrowing", () => {
  const summary = summarizePlan({
    headline: {
      kind: "plan",
      total_borrowed: 9000,
      monthly_payment: 62.5,
      income_share_pct: 4,
      repayment_months: 144,
      breakdown: { borrowed_by_year: [2000, 2200, 2300, 2500], repaid: 9000, interest_after_grad: 0 },
    },
    explanation: { kind: "plan", title: "t", lead: "l", details: [], fixes: [] },
    result: {
      borrowing_strategy: {
        "1|NELFUND (modelled)|Standard Repayment Plan": { amount: 2200, year: 1, source: "NELFUND (modelled)" },
        "0|NELFUND (modelled)|Standard Repayment Plan": { amount: 2000, year: 0, source: "NELFUND (modelled)" },
      },
    },
    link: { url: "https://gradbuddy.io/example" },
  });
  assert.equal(summary.totalBorrowed, 900000);
  assert.deepEqual(summary.strategy.map((s) => s.year), [1, 2]);
  assert.equal(summary.shareUrl, "https://gradbuddy.io/example");
});
