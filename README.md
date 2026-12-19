# 🎒 Knapsack Campus

**Cosmo Hacks 2026 — College/University division (solo, Nigeria).**
Theme: Tech for Student & Community Life.

Nigerian students now face real loan decisions — NELFUND student loans, rising
school fees, uncertain family support — with no tool that answers: *"How much
should I borrow, from where, and what will it cost me after graduation — and
can my weekly budget survive the semester?"* Every semester is a knapsack
problem solved by guesswork. Knapsack Campus packs it properly.

## What it does

1. **Degree plan** — enter yearly costs (fees, accommodation, feeding,
   transport, data, materials), family contribution, bursaries, loan offers
   available to you (NELFUND modelled interest-free; optional cooperative
   loan), and expected starting salary. The app calls the
   [GradBuddy Plan API](https://plan.gradbuddy.io/openapi.yaml)
   (`POST /v1/plan`, `fill_defaults: false`) — GradBuddy's optimizer returns
   the cheapest borrowing plan per year, the monthly payment after
   graduation, total repaid, a plain-language explanation, fixes when no
   plan works, and a signed share link.
2. **Weekly knapsack** — a local solver splits this week's money across
   feeding/transport/data/materials/savings/flex: survival minimums first,
   then each extra ₦500 goes where it helps most. If minimums exceed the
   money available, it says so instead of inventing money.
3. **Study hours** — allocates the week's study hours across courses by
   credit units, boosted as a test approaches.

Coming next in the build window: scenario compare (borrow vs family-only,
course A vs course B) and shareable department cost templates.

## How the GradBuddy API is used

- No API key or signup (per the API docs). Requests go through a tiny
  same-origin proxy (`server/proxy.mjs`) that sets a custom `User-Agent`,
  as the docs request, since CORS is undocumented.
- `fill_defaults: false` with a complete `Person`: every economic field is
  the student's own Nigerian figures. Because the API's internal loan caps
  are dollar-scale, amounts are sent in hundreds of naira and results
  scaled back ×100 for display in ₦ (verified live: raw naira amounts come
  back unfunded). The API still
  requires a valid US college/major/state to identify a plan, so a fixed
  carrier identity is sent and every cost/aid/loan/salary field is
  overridden — see `src/gradbuddy.js`.
- US federal loans and Parent PLUS are switched off; NELFUND/cooperative
  offers are sent as `loan_offers`.

## Run it

```bash
npm start        # http://127.0.0.1:8791
npm test         # node:test suites for the solvers + API payload mapping
```

Zero dependencies; Node 18+.

## Disclosure

Built during the Cosmo Hacks 2026 build window (19 Dec 2026 – 18 Jan 2027).
AI assistance (Muse) was used in designing and writing this project, as
disclosed per hackathon rules. Loan figures are estimates — confirm terms
with your school and lender before borrowing.
