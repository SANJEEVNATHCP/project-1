# Campaign Budget and Bidding Calculator

## Overview
The Campaign Budget and Bidding Calculator provides deterministic, backend-computed educational estimates for budget pacing, click/conversion forecasting, profitability, break-even thresholds, bidding strategy trade-offs, and Conservative/Expected/Optimistic scenario comparisons.

---

## 1. Default Educational Business Scenario
- **Monthly campaign budget**: ₹20,000.00
- **Campaign duration**: 30 days
- **Average order value (AOV)**: ₹1,499.00
- **Gross margin**: 50%
- **Break-even CPA**: `₹1,499 × 0.50 = ₹749.50` (~₹750)
- **Break-even ROAS**: `1 / 0.50 = 2.00x`
- **Healthy target CPA**: ≤ ₹500.00

---

## 2. Deterministic Formulas (Fixed `Decimal` Precision)

### Budget Calculations
- `Daily budget = Monthly budget / Campaign duration`
- `Total planned budget = Daily budget × Campaign duration`
- `Remaining budget = Total planned budget − Simulated spend`
- `Budget utilisation (%) = (Simulated spend / Total planned budget) × 100`

### Estimate Calculations
- `Estimated clicks = Budget / Average CPC`
- `Estimated impressions = Estimated clicks / (CTR % / 100)`
- `Estimated conversions = Estimated clicks × (Conversion Rate % / 100)`
- `Estimated CPA = Budget / Estimated conversions`
- `Estimated revenue = Estimated conversions × Average Order Value`
- `Estimated ROAS = Estimated revenue / Budget`

### Profitability Analysis
- `Estimated gross profit = Estimated revenue × (Gross margin % / 100)`
- `Estimated contribution after advertising = Estimated gross profit − Advertising cost`
- `Break-even CPA = AOV × (Gross margin % / 100)`
- `Break-even ROAS = 100 / Gross margin %`

---

## 3. Worked Example
Suppose a student configures:
- Monthly budget = **₹20,000**, Duration = **20 days**, Simulated spend = **₹5,000**
- Avg CPC = **₹25**, CTR = **4%**, CVR = **5%**, AOV = **₹1,500**, Gross Margin = **50%**

Results:
- `Daily budget = 20,000 / 20 = ₹1,000.00`
- `Remaining budget = 20,000 − 5,000 = ₹15,000.00` (`25.00%` utilisation)
- `Estimated clicks = 20,000 / 25 = 800.00`
- `Estimated impressions = 800 / 0.04 = 20,000`
- `Estimated conversions = 800 × 0.05 = 40.00`
- `Estimated CPA = 20,000 / 40 = ₹500.00`
- `Estimated revenue = 40 × 1,500 = ₹60,000.00`
- `Estimated ROAS = 60,000 / 20,000 = 3.00x`
- `Estimated gross profit = 60,000 × 0.50 = ₹30,000.00`
- `Contribution after advertising = 30,000 − 20,000 = ₹10,000.00`

---

## 4. Validation & Boundaries
- Rejects zero or negative CPC, CTR, CVR, budget, AOV, or duration (`HTTP 400`).
- Rejects non-finite (`NaN`/`Infinity`) and extreme values (`budget > 100,000,000`, `AOV > 10,000,000`, `CPC > 100,000`).
- All outputs are labeled as simplified educational estimates, not guaranteed live results or market benchmarks.

---

## 5. Endpoints & UI
- `GET /api/v1/simulators/google-ads/budget-calculator/` — Default scenario & 5 educational bidding strategy guides.
- `POST /api/v1/simulators/google-ads/budget-calculator/` — Deterministic calculation + scenario comparison.
- UI: `frontend/src/features/simulators/components/BudgetCalculatorPanel.tsx` integrated into Step 4 of `GoogleAdsSimulatorPage.tsx`.
