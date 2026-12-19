import { test } from "node:test";
import assert from "node:assert/strict";
import { allocateWeeklyBudget, allocateStudyHours } from "../src/knapsack.js";

const CATS = [
  { name: "Feeding", minimum: 8000, target: 15000, weight: 3 },
  { name: "Transport", minimum: 3000, target: 6000, weight: 2 },
  { name: "Data", minimum: 1000, target: 3000, weight: 2 },
  { name: "Savings", minimum: 0, target: 5000, weight: 1 },
];

test("weekly budget funds minimums first and never overspends", () => {
  const { allocations, unallocated, shortfall } = allocateWeeklyBudget(20000, CATS);
  assert.equal(shortfall, 0);
  const spent = allocations.reduce((s, a) => s + a.allocated, 0);
  assert.ok(spent <= 20000);
  assert.equal(spent + unallocated, 20000);
  for (const a of allocations) assert.ok(a.allocated >= a.minimum, a.name);
  for (const a of allocations) assert.ok(a.allocated <= a.target, a.name);
});

test("weekly budget reports a shortfall instead of inventing money", () => {
  const { allocations, shortfall } = allocateWeeklyBudget(6000, CATS);
  assert.equal(shortfall, 6000); // minimums total 12000
  assert.ok(allocations.reduce((s, a) => s + a.allocated, 0) <= 6000);
});

test("study hours follow credit units and test urgency, summing to the total", () => {
  const plan = allocateStudyHours(20, [
    { name: "MTH 201", creditUnits: 3, daysToTest: 21 },
    { name: "PHY 205", creditUnits: 3, daysToTest: 2 },
    { name: "GST 101", creditUnits: 1, daysToTest: 21 },
  ]);
  assert.equal(plan.reduce((s, c) => s + c.hours, 0), 20);
  assert.equal(plan[0].name, "PHY 205"); // same credits, test is sooner
  assert.ok(plan.find((c) => c.name === "GST 101").hours < plan.find((c) => c.name === "MTH 201").hours);
});
