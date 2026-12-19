import { fetchPlan } from "./gradbuddy.js";
import { allocateWeeklyBudget, allocateStudyHours } from "./knapsack.js";

const naira = (n) => "₦" + Math.round(Number(n) || 0).toLocaleString("en-NG");
const el = (id) => document.getElementById(id);

const WEEKLY_CATEGORIES = [
  { name: "Feeding", minimum: 8000, target: 15000, weight: 3 },
  { name: "Transport", minimum: 3000, target: 6000, weight: 2 },
  { name: "Data & airtime", minimum: 1000, target: 3000, weight: 2 },
  { name: "Materials", minimum: 0, target: 4000, weight: 1.5 },
  { name: "Savings", minimum: 0, target: 5000, weight: 1 },
  { name: "Flex", minimum: 0, target: 4000, weight: 0.5 },
];

const DEFAULT_COURSES = [
  { name: "MTH 201", creditUnits: 3, daysToTest: 21 },
  { name: "PHY 205", creditUnits: 3, daysToTest: 9 },
  { name: "CSC 211", creditUnits: 2, daysToTest: 14 },
  { name: "GST 101", creditUnits: 1, daysToTest: 28 },
];

el("course-rows").innerHTML = DEFAULT_COURSES.map(
  (c, i) => `<div class="course">
    <label>Course <input data-course="${i}" data-field="name" value="${c.name}"></label>
    <label>Credit units <input data-course="${i}" data-field="creditUnits" type="number" min="0" value="${c.creditUnits}"></label>
    <label>Days to test <input data-course="${i}" data-field="daysToTest" type="number" min="0" value="${c.daysToTest}"></label>
  </div>`
).join("");

el("plan-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const f = new FormData(event.target);
  const get = (k) => Number(f.get(k)) || 0;
  const out = el("plan-result");
  out.textContent = "Asking the GradBuddy optimizer…";
  try {
    const plan = await fetchPlan({
      fees: get("fees"),
      accommodation: get("accommodation"),
      feeding: get("feeding"),
      transport: get("transport"),
      data: get("data"),
      materials: get("materials"),
      familyContribution: get("familyContribution"),
      sideIncome: get("sideIncome"),
      scholarships: get("bursary") > 0
        ? [{ name: "Bursary / scholarship", amount: get("bursary"), isRecurring: true }]
        : [],
      startingIncome: get("startingIncome"),
      years: get("years"),
      nelfund: { enabled: f.get("nelfund") === "on", rate: 0, termYears: 15 },
      cooperative: {
        enabled: f.get("cooperative") === "on",
        name: "Cooperative loan",
        rate: get("coopRate") / 100,
        termYears: 5,
      },
    });
    if (plan.kind === "no-plan") {
      out.innerHTML = `<h3>No workable plan yet</h3>
        <p>${plan.explanation.lead}</p>
        <ul>${plan.explanation.fixes.map((x) => `<li>${x}</li>`).join("")}</ul>`;
      return;
    }
    out.innerHTML = `
      <h3>Borrow ${naira(plan.totalBorrowed)} in total, repay ${naira(plan.totalRepaid)}</h3>
      <p>About <strong>${naira(plan.monthlyPayment)}/month</strong> after graduation
      (${plan.incomeSharePct ?? "—"}% of starting salary) over
      ${plan.repaymentMonths ?? "—"} months.</p>
      <table><thead><tr><th>Year</th><th>Borrow from</th><th>Amount</th></tr></thead>
      <tbody>${plan.strategy.map((s) => `<tr><td>${s.year}</td><td>${s.source}</td><td>${naira(s.amount)}</td></tr>`).join("")}</tbody></table>
      <details><summary>GradBuddy's own explanation (amounts are your ₦ figures)</summary>
      <p>${plan.explanation.title}</p><p>${plan.explanation.lead}</p>
      <ul>${plan.explanation.details.map((d) => `<li>${d}</li>`).join("")}</ul></details>
      ${plan.shareUrl ? `<p><a href="${plan.shareUrl}" target="_blank" rel="noopener">Open this plan on GradBuddy</a></p>` : ""}`;
  } catch (err) {
    out.textContent = `Could not build the plan: ${err.message}`;
  }
});

el("weekly-btn").addEventListener("click", () => {
  const total = Number(el("weekly-total").value) || 0;
  const { allocations, unallocated, shortfall } = allocateWeeklyBudget(total, WEEKLY_CATEGORIES);
  el("weekly-result").innerHTML = `
    ${shortfall > 0 ? `<p class="warn">⚠️ Your survival minimums exceed this week's money by ${naira(shortfall)} — minimums were scaled down.</p>` : ""}
    <table><thead><tr><th>Category</th><th>This week</th><th>Minimum</th><th>Target</th></tr></thead>
    <tbody>${allocations.map((a) => `<tr><td>${a.name}</td><td>${naira(a.allocated)}</td><td>${naira(a.minimum)}</td><td>${naira(a.target)}</td></tr>`).join("")}</tbody></table>
    ${unallocated > 0 ? `<p>Unallocated: ${naira(unallocated)} — every category hit its target.</p>` : ""}`;
});

el("study-btn").addEventListener("click", () => {
  const courses = DEFAULT_COURSES.map((_, i) => ({
    name: document.querySelector(`[data-course="${i}"][data-field="name"]`).value,
    creditUnits: Number(document.querySelector(`[data-course="${i}"][data-field="creditUnits"]`).value) || 0,
    daysToTest: Number(document.querySelector(`[data-course="${i}"][data-field="daysToTest"]`).value) || 0,
  }));
  const plan = allocateStudyHours(Number(el("study-total").value) || 0, courses);
  el("study-result").innerHTML = `
    <table><thead><tr><th>Course</th><th>Hours this week</th><th>Why</th></tr></thead>
    <tbody>${plan.map((c) => `<tr><td>${c.name}</td><td>${c.hours}</td><td>${c.creditUnits} credit units, test in ${c.daysToTest} days</td></tr>`).join("")}</tbody></table>`;
});
