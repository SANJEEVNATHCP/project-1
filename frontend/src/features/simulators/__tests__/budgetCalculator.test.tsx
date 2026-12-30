import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { BudgetCalculatorPanel } from "../components/BudgetCalculatorPanel"
import { apiClient } from "@/services/apiClient"
import type { BudgetCalculatorResponse } from "@/types/simulator"

const MOCK_RESPONSE: BudgetCalculatorResponse = {
  is_educational_estimate: true,
  disclaimer:
    "Simplified educational estimates and illustrative scenarios only — not guaranteed business results or real market benchmarks.",
  default_scenario: {
    monthly_budget: 20000,
    duration_days: 30,
    aov: 1499,
    gross_margin_percent: 50,
    break_even_cpa: 749.5,
    break_even_roas: 2.0,
    healthy_target_cpa: 500,
    avg_cpc: 25,
    estimated_ctr_percent: 4,
    estimated_cvr_percent: 4,
    simulated_spend: 0,
    bidding_strategy: "maximize_clicks",
  },
  bidding_strategies: [
    {
      id: "maximize_clicks",
      name: "Maximise clicks",
      optimizes_for: "Driving the highest possible click volume within your daily budget.",
      when_appropriate: "Traffic building.",
      required_data: "Minimal.",
      limitations: "May attract lower-intent clicks.",
    },
    {
      id: "target_cpa",
      name: "Target CPA",
      optimizes_for: "Achieving conversions at or below target CPA.",
      when_appropriate: "Mature campaigns.",
      required_data: "Conversion history.",
      limitations: "Too-low CPA restricts traffic.",
    },
  ],
  selected_bidding_strategy: "maximize_clicks",
  budget_summary: {
    monthly_budget: 20000,
    campaign_duration_days: 30,
    daily_budget: 666.67,
    total_planned_budget: 20000.1,
    simulated_spend: 5000,
    remaining_budget: 15000.1,
    budget_utilisation_percent: 25,
  },
  estimates: {
    estimated_impressions: 20000,
    estimated_clicks: 800,
    estimated_conversions: 32,
    estimated_cpa: 625,
    estimated_revenue: 47968,
    estimated_roas: 2.4,
  },
  profitability: {
    revenue: 47968,
    estimated_gross_profit: 23984,
    advertising_cost: 20000,
    estimated_contribution_after_advertising: 3984,
    cpa: 625,
    roas: 2.4,
    break_even_cpa: 749.5,
    break_even_roas: 2.0,
    target_cpa: 500,
    is_profitable: true,
    within_healthy_target_cpa: false,
  },
  assumptions: {
    budget: 20000,
    avg_cpc: 25,
    estimated_ctr_percent: 4,
    estimated_cvr_percent: 4,
    aov: 1499,
    gross_margin_percent: 50,
    target_cpa: 500,
  },
  scenarios: {
    conservative: {
      label: "Conservative",
      assumptions: { budget: 20000, avg_cpc: 31.25, estimated_ctr_percent: 3, estimated_cvr_percent: 2.8, aov: 1499, gross_margin_percent: 50, target_cpa: 500 },
      estimates: { estimated_impressions: 21333, estimated_clicks: 640, estimated_conversions: 17.92, estimated_cpa: 1116.07, estimated_revenue: 26862.08, estimated_roas: 1.34 },
      profitability: { revenue: 26862.08, estimated_gross_profit: 13431.04, advertising_cost: 20000, estimated_contribution_after_advertising: -6568.96, cpa: 1116.07, roas: 1.34, break_even_cpa: 749.5, break_even_roas: 2.0, target_cpa: 500, is_profitable: false, within_healthy_target_cpa: false },
    },
    expected: {
      label: "Expected",
      assumptions: { budget: 20000, avg_cpc: 25, estimated_ctr_percent: 4, estimated_cvr_percent: 4, aov: 1499, gross_margin_percent: 50, target_cpa: 500 },
      estimates: { estimated_impressions: 20000, estimated_clicks: 800, estimated_conversions: 32, estimated_cpa: 625, estimated_revenue: 47968, estimated_roas: 2.4 },
      profitability: { revenue: 47968, estimated_gross_profit: 23984, advertising_cost: 20000, estimated_contribution_after_advertising: 3984, cpa: 625, roas: 2.4, break_even_cpa: 749.5, break_even_roas: 2.0, target_cpa: 500, is_profitable: true, within_healthy_target_cpa: false },
    },
    optimistic: {
      label: "Optimistic",
      assumptions: { budget: 20000, avg_cpc: 21.25, estimated_ctr_percent: 5, estimated_cvr_percent: 5.2, aov: 1499, gross_margin_percent: 50, target_cpa: 500 },
      estimates: { estimated_impressions: 18824, estimated_clicks: 941.18, estimated_conversions: 48.94, estimated_cpa: 408.66, estimated_revenue: 73361.06, estimated_roas: 3.67 },
      profitability: { revenue: 73361.06, estimated_gross_profit: 36680.53, advertising_cost: 20000, estimated_contribution_after_advertising: 16680.53, cpa: 408.66, roas: 3.67, break_even_cpa: 749.5, break_even_roas: 2.0, target_cpa: 500, is_profitable: true, within_healthy_target_cpa: true },
    },
  },
}

describe("BudgetCalculatorPanel", () => {
  it("loads default educational scenario, renders strategy guide, profitability, and scenario comparison", async () => {
    vi.spyOn(apiClient, "getBudgetCalculatorDefaults").mockResolvedValue(MOCK_RESPONSE)
    const calcSpy = vi.spyOn(apiClient, "calculateBudgetAndBidding").mockResolvedValue(MOCK_RESPONSE)
    const syncSpy = vi.fn()

    render(<BudgetCalculatorPanel onSyncToCampaign={syncSpy} />)

    expect(screen.getByText(/Default Educational Business Scenario/i)).toBeTruthy()
    await waitFor(() => {
      expect(screen.getByText(/Bidding Strategy Guide: Maximise clicks/i)).toBeTruthy()
    })

    expect(screen.getByText(/Profitability & Break-Even Analysis/i)).toBeTruthy()
    expect(screen.getByText(/Illustrative Scenario Comparison/i)).toBeTruthy()
    expect(screen.getByText("Conservative")).toBeTruthy()
    expect(screen.getByText("Expected")).toBeTruthy()
    expect(screen.getByText("Optimistic")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /Calculate Estimates/i }))
    await waitFor(() => expect(calcSpy).toHaveBeenCalled())
    expect(syncSpy).toHaveBeenCalledWith({
      daily_budget: 666.67,
      duration_days: 30,
      bidding_strategy: "maximize_clicks",
    })
  })
})
