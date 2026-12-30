import { useEffect, useState } from "react"
import { Calculator, Info, RotateCcw, TrendingUp } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { apiClient } from "@/services/apiClient"
import type { BudgetCalculatorInput, BudgetCalculatorResponse } from "@/types/simulator"

const DEFAULT_INPUT: BudgetCalculatorInput = {
  monthly_budget: 20000,
  duration_days: 30,
  aov: 1499,
  gross_margin_percent: 50,
  avg_cpc: 25,
  estimated_ctr_percent: 4,
  estimated_cvr_percent: 4,
  target_cpa: 500,
  simulated_spend: 0,
  bidding_strategy: "maximize_clicks",
}

export function BudgetCalculatorPanel({
  selectedBiddingStrategy,
  onSyncToCampaign,
}: {
  selectedBiddingStrategy?: string
  onSyncToCampaign?: (patch: { daily_budget: number; duration_days: number; bidding_strategy: string }) => void
}) {
  const [form, setForm] = useState<BudgetCalculatorInput>({
    ...DEFAULT_INPUT,
    bidding_strategy: selectedBiddingStrategy || DEFAULT_INPUT.bidding_strategy,
  })
  const [data, setData] = useState<BudgetCalculatorResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const runCalculation = async (payload: BudgetCalculatorInput) => {
    setLoading(true)
    setErrors({})
    try {
      const res = await apiClient.calculateBudgetAndBidding(payload)
      setData(res)
      onSyncToCampaign?.({
        daily_budget: res.budget_summary.daily_budget,
        duration_days: res.budget_summary.campaign_duration_days,
        bidding_strategy: payload.bidding_strategy,
      })
    } catch (err: unknown) {
      const e = err as { payload?: { validation_errors?: Record<string, string> }; message?: string }
      if (e?.payload?.validation_errors) {
        setErrors(e.payload.validation_errors)
      } else {
        setErrors({ general: e?.message || "Could not calculate budget estimates." })
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const loadDefaults = async () => {
      try {
        const res = await apiClient.getBudgetCalculatorDefaults()
        setData(res)
      } catch {
        // Ignore silent initial load failure; user can click Calculate
      }
    }
    loadDefaults()
  }, [])

  const activeStrategy = data?.bidding_strategies.find((s) => s.id === form.bidding_strategy)

  const budgetChartData = data
    ? [
        { name: "Simulated Spend", amount: data.budget_summary.simulated_spend },
        { name: "Remaining Budget", amount: Math.max(0, data.budget_summary.remaining_budget) },
      ]
    : []

  const scenarioComparisonChartData = data
    ? [
        {
          scenario: "Conservative",
          clicks: data.scenarios.conservative.estimates.estimated_clicks,
          conversions: data.scenarios.conservative.estimates.estimated_conversions,
          revenue: data.scenarios.conservative.estimates.estimated_revenue,
          adSpend: data.budget_summary.monthly_budget,
          cpa: data.scenarios.conservative.estimates.estimated_cpa,
          targetCpa: data.profitability.target_cpa,
        },
        {
          scenario: "Expected",
          clicks: data.scenarios.expected.estimates.estimated_clicks,
          conversions: data.scenarios.expected.estimates.estimated_conversions,
          revenue: data.scenarios.expected.estimates.estimated_revenue,
          adSpend: data.budget_summary.monthly_budget,
          cpa: data.scenarios.expected.estimates.estimated_cpa,
          targetCpa: data.profitability.target_cpa,
        },
        {
          scenario: "Optimistic",
          clicks: data.scenarios.optimistic.estimates.estimated_clicks,
          conversions: data.scenarios.optimistic.estimates.estimated_conversions,
          revenue: data.scenarios.optimistic.estimates.estimated_revenue,
          adSpend: data.budget_summary.monthly_budget,
          cpa: data.scenarios.optimistic.estimates.estimated_cpa,
          targetCpa: data.profitability.target_cpa,
        },
      ]
    : []

  return (
    <div className="space-y-6">
      {/* Default Educational Scenario */}
      <Alert variant="info" title="Default Educational Business Scenario">
        <div className="space-y-2 text-xs text-slate-700">
          <p>
            Monthly budget: <strong>₹20,000</strong> · Duration: <strong>30 days</strong> · Average Order Value (AOV):{" "}
            <strong>₹1,499</strong> · Gross Margin: <strong>50%</strong> · Break-even CPA: <strong>~₹750</strong> ·
            Break-even ROAS: <strong>2.0x</strong> · Healthy Target CPA: <strong>≤ ₹500</strong>
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setForm(DEFAULT_INPUT)
              runCalculation(DEFAULT_INPUT)
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Default Scenario
          </Button>
        </div>
      </Alert>

      {/* Calculator Inputs */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Calculator className="h-4 w-4 text-blue-600" />
            Campaign Budget &amp; Estimate Inputs
          </CardTitle>
          <CardDescription>
            All calculations run deterministically on the backend using fixed decimal precision.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Monthly Budget (₹)</label>
              <Input
                type="number"
                aria-label="Monthly Budget"
                value={form.monthly_budget}
                error={errors.monthly_budget}
                onChange={(e) => setForm({ ...form, monthly_budget: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Campaign Duration (Days)</label>
              <Input
                type="number"
                aria-label="Campaign Duration"
                value={form.duration_days}
                error={errors.duration_days}
                onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Simulated Spend So Far (₹)</label>
              <Input
                type="number"
                aria-label="Simulated Spend"
                value={form.simulated_spend}
                error={errors.simulated_spend}
                onChange={(e) => setForm({ ...form, simulated_spend: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Average Order Value (₹)</label>
              <Input
                type="number"
                aria-label="Average Order Value"
                value={form.aov}
                error={errors.aov}
                onChange={(e) => setForm({ ...form, aov: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Gross Margin (%)</label>
              <Input
                type="number"
                aria-label="Gross Margin"
                value={form.gross_margin_percent}
                error={errors.gross_margin_percent}
                onChange={(e) => setForm({ ...form, gross_margin_percent: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Healthy Target CPA (₹)</label>
              <Input
                type="number"
                aria-label="Target CPA"
                value={form.target_cpa}
                error={errors.target_cpa}
                onChange={(e) => setForm({ ...form, target_cpa: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Avg. CPC Assumption (₹)</label>
              <Input
                type="number"
                aria-label="Average CPC"
                value={form.avg_cpc}
                error={errors.avg_cpc}
                onChange={(e) => setForm({ ...form, avg_cpc: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Estimated CTR (%)</label>
              <Input
                type="number"
                step="0.1"
                aria-label="Estimated CTR"
                value={form.estimated_ctr_percent}
                error={errors.estimated_ctr_percent}
                onChange={(e) => setForm({ ...form, estimated_ctr_percent: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Estimated Conversion Rate (%)</label>
              <Input
                type="number"
                step="0.1"
                aria-label="Estimated Conversion Rate"
                value={form.estimated_cvr_percent}
                error={errors.estimated_cvr_percent}
                onChange={(e) => setForm({ ...form, estimated_cvr_percent: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Educational Bidding Strategy</label>
              <Select
                aria-label="Educational Bidding Strategy"
                value={form.bidding_strategy}
                onChange={(e) => setForm({ ...form, bidding_strategy: e.target.value })}
                options={[
                  { label: "Manual CPC", value: "manual_cpc" },
                  { label: "Maximise clicks", value: "maximize_clicks" },
                  { label: "Maximise conversions", value: "maximize_conversions" },
                  { label: "Target CPA", value: "target_cpa" },
                  { label: "Target ROAS", value: "target_roas" },
                ]}
              />
            </div>
            <div className="flex items-end">
              <Button type="button" onClick={() => runCalculation(form)} disabled={loading}>
                {loading ? "Calculating..." : "Calculate Estimates"}
              </Button>
            </div>
          </div>
          {errors.general && <p className="text-xs text-red-600">{errors.general}</p>}
        </CardContent>
      </Card>

      {/* Bidding Strategy Education */}
      {activeStrategy && (
        <Card className="border-slate-200 bg-slate-50/70">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Info className="h-4 w-4 text-blue-600" />
              Bidding Strategy Guide: {activeStrategy.name}
            </CardTitle>
            <CardDescription className="text-xs">
              Selecting a bidding strategy is educational and does not guarantee live campaign performance.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
            <p><strong>Optimises for:</strong> {activeStrategy.optimizes_for}</p>
            <p><strong>When appropriate:</strong> {activeStrategy.when_appropriate}</p>
            <p><strong>Required data:</strong> {activeStrategy.required_data}</p>
            <p><strong>Limitations:</strong> {activeStrategy.limitations}</p>
          </CardContent>
        </Card>
      )}

      {data && (
        <>
          {/* Budget & Estimate Results */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="p-4">
                <CardDescription>Daily Budget</CardDescription>
                <CardTitle className="text-xl">₹{data.budget_summary.daily_budget.toLocaleString()}</CardTitle>
                <p className="text-xs text-slate-500">
                  Total planned: ₹{data.budget_summary.total_planned_budget.toLocaleString()}
                </p>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="p-4">
                <CardDescription>Remaining Budget</CardDescription>
                <CardTitle className="text-xl">₹{data.budget_summary.remaining_budget.toLocaleString()}</CardTitle>
                <p className="text-xs text-slate-500">
                  Utilisation: {data.budget_summary.budget_utilisation_percent}%
                </p>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="p-4">
                <CardDescription>Est. Clicks / Conversions</CardDescription>
                <CardTitle className="text-xl">
                  {data.estimates.estimated_clicks} / {data.estimates.estimated_conversions}
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Est. Impressions: {data.estimates.estimated_impressions.toLocaleString()}
                </p>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="p-4">
                <CardDescription>Est. CPA / ROAS</CardDescription>
                <CardTitle className="text-xl">
                  ₹{data.estimates.estimated_cpa} / {data.estimates.estimated_roas}x
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Est. Revenue: ₹{data.estimates.estimated_revenue.toLocaleString()}
                </p>
              </CardHeader>
            </Card>
          </div>

          {/* Profitability Analysis */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                  Profitability &amp; Break-Even Analysis
                </CardTitle>
                <div className="flex gap-2">
                  <Badge variant={data.profitability.is_profitable ? "success" : "error"}>
                    {data.profitability.is_profitable ? "Profitable Estimate" : "Below Break-Even"}
                  </Badge>
                  <Badge variant={data.profitability.within_healthy_target_cpa ? "success" : "warning"}>
                    {data.profitability.within_healthy_target_cpa ? "Within Target CPA" : "Above Target CPA"}
                  </Badge>
                </div>
              </div>
              <CardDescription>{data.disclaimer}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-4">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-slate-500">Est. Revenue</p>
                <p className="font-semibold">₹{data.profitability.revenue.toLocaleString()}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-slate-500">Est. Gross Profit ({data.assumptions.gross_margin_percent}%)</p>
                <p className="font-semibold">₹{data.profitability.estimated_gross_profit.toLocaleString()}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-slate-500">Advertising Cost</p>
                <p className="font-semibold">₹{data.profitability.advertising_cost.toLocaleString()}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-slate-500">Contribution After Ad Spend</p>
                <p className={`font-semibold ${data.profitability.is_profitable ? "text-emerald-700" : "text-red-600"}`}>
                  ₹{data.profitability.estimated_contribution_after_advertising.toLocaleString()}
                </p>
              </div>
              <div className="rounded-lg border bg-slate-50 p-3 sm:col-span-4 text-xs text-slate-600">
                Assumptions used: Budget ₹{data.assumptions.budget.toLocaleString()}, Avg CPC ₹{data.assumptions.avg_cpc},
                CTR {data.assumptions.estimated_ctr_percent}%, CVR {data.assumptions.estimated_cvr_percent}%, AOV ₹
                {data.assumptions.aov}, Break-even CPA ₹{data.profitability.break_even_cpa}, Break-even ROAS{" "}
                {data.profitability.break_even_roas}x.
              </div>
            </CardContent>
          </Card>

          {/* Scenario Comparison Table */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Illustrative Scenario Comparison</CardTitle>
              <CardDescription>
                Compare Conservative, Expected, and Optimistic assumptions (educational illustrations, not market benchmarks).
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="py-2 pr-3">Scenario</th>
                    <th className="py-2 pr-3">CPC (₹)</th>
                    <th className="py-2 pr-3">CTR / CVR</th>
                    <th className="py-2 pr-3">Est. Clicks</th>
                    <th className="py-2 pr-3">Est. Conv.</th>
                    <th className="py-2 pr-3">Est. CPA (₹)</th>
                    <th className="py-2 pr-3">Est. Revenue (₹)</th>
                    <th className="py-2">Est. ROAS</th>
                  </tr>
                </thead>
                <tbody>
                  {(["conservative", "expected", "optimistic"] as const).map((key) => {
                    const row = data.scenarios[key]
                    return (
                      <tr key={key} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-medium">{row.label}</td>
                        <td className="py-2 pr-3">₹{row.assumptions.avg_cpc}</td>
                        <td className="py-2 pr-3">
                          {row.assumptions.estimated_ctr_percent}% / {row.assumptions.estimated_cvr_percent}%
                        </td>
                        <td className="py-2 pr-3">{row.estimates.estimated_clicks}</td>
                        <td className="py-2 pr-3">{row.estimates.estimated_conversions}</td>
                        <td className="py-2 pr-3">₹{row.estimates.estimated_cpa}</td>
                        <td className="py-2 pr-3">₹{row.estimates.estimated_revenue.toLocaleString()}</td>
                        <td className="py-2">{row.estimates.estimated_roas}x</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Recharts Visualisations */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Budget Allocation (₹)</CardTitle>
              </CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={budgetChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="amount" name="Amount (₹)" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Estimated Clicks &amp; Conversions by Scenario</CardTitle>
              </CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scenarioComparisonChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="scenario" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="clicks" name="Est. Clicks" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="conversions" name="Est. Conversions" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Estimated Revenue vs Advertising Spend (₹)</CardTitle>
              </CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scenarioComparisonChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="scenario" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="revenue" name="Est. Revenue (₹)" fill="#059669" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="adSpend" name="Ad Spend (₹)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Estimated CPA vs Target CPA (₹)</CardTitle>
              </CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scenarioComparisonChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="scenario" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="cpa" name="Est. CPA (₹)" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="targetCpa" name="Target CPA (₹)" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
