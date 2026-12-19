// Local knapsack layer: the weekly decisions the degree plan leaves behind.
//
// Two small deterministic solvers, both explainable in one sentence each:
//  1. allocateWeeklyBudget — split a week's money across categories. Every
//     category first gets its survival minimum; the remainder is handed out
//     in fixed increments to whichever category gains the most from the next
//     increment (priority weight, discounted as it approaches its target).
//  2. allocateStudyHours — split available study hours across courses by
//     credit units, boosted as a test approaches.

export function allocateWeeklyBudget(total, categories, { increment = 500 } = {}) {
  const budget = Math.max(0, Number(total) || 0);
  const cats = categories.map((c) => ({
    name: c.name,
    minimum: Math.max(0, Number(c.minimum) || 0),
    target: Math.max(Number(c.target) || 0, Number(c.minimum) || 0),
    weight: Math.max(0.01, Number(c.weight) || 1),
    allocated: 0,
  }));

  const minimumTotal = cats.reduce((s, c) => s + c.minimum, 0);
  if (minimumTotal > budget) {
    // Survival mode: scale minimums down proportionally and say so.
    const scale = minimumTotal === 0 ? 0 : budget / minimumTotal;
    for (const c of cats) c.allocated = Math.floor(c.minimum * scale);
    return {
      allocations: cats.map(({ name, allocated, minimum, target }) => ({ name, allocated, minimum, target })),
      unallocated: budget - cats.reduce((s, c) => s + c.allocated, 0),
      shortfall: minimumTotal - budget,
    };
  }

  for (const c of cats) c.allocated = c.minimum;
  let remaining = budget - minimumTotal;

  const marginalGain = (c) => {
    if (c.allocated >= c.target) return 0;
    const progress = c.target === 0 ? 1 : c.allocated / c.target;
    return c.weight / (1 + 2 * progress);
  };

  while (remaining >= increment) {
    let best = null;
    let bestGain = 0;
    for (const c of cats) {
      const gain = marginalGain(c);
      if (gain > bestGain) {
        bestGain = gain;
        best = c;
      }
    }
    if (!best) break;
    const step = Math.min(increment, remaining, best.target - best.allocated);
    if (step <= 0) break;
    best.allocated += step;
    remaining -= step;
  }

  return {
    allocations: cats.map(({ name, allocated, minimum, target }) => ({ name, allocated, minimum, target })),
    unallocated: remaining,
    shortfall: 0,
  };
}

export function allocateStudyHours(totalHours, courses) {
  const hours = Math.max(0, Number(totalHours) || 0);
  const weighted = courses.map((c) => {
    const credits = Math.max(0, Number(c.creditUnits) || 0);
    const days = Math.max(0, Number(c.daysToTest) || 0);
    // A test tomorrow roughly triples a course's claim on the week.
    const urgency = 1 + 14 / (days + 7);
    return { name: c.name, creditUnits: credits, daysToTest: days, weight: credits * urgency };
  });
  const totalWeight = weighted.reduce((s, c) => s + c.weight, 0);
  if (totalWeight === 0 || hours === 0) {
    return weighted.map((c) => ({ ...c, hours: 0 }));
  }
  // Round to half hours, then hand any rounding remainder to the heaviest course.
  const result = weighted.map((c) => ({
    ...c,
    hours: Math.round(((hours * c.weight) / totalWeight) * 2) / 2,
  }));
  const drift = Math.round((hours - result.reduce((s, c) => s + c.hours, 0)) * 2) / 2;
  if (drift !== 0) {
    const heaviest = result.reduce((a, b) => (b.weight > a.weight ? b : a));
    heaviest.hours = Math.max(0, heaviest.hours + drift);
  }
  return result.sort((a, b) => b.hours - a.hours);
}
