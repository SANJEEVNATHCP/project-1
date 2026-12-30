import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { AdAssetsPanel, RsaEditorPanel } from "../components/RsaAndAssetsPanel"
import type { GoogleAdsCampaignState } from "@/types/simulator"

function buildBaseState(): GoogleAdsCampaignState {
  return {
    current_step: 8,
    objective: "leads",
    campaign_name: "BrewBox Search Leads",
    practice_brand_name: "BrewBox Cafe",
    campaign_type: "search",
    landing_page_url: "https://brewbox.example.com/offer",
    target_location: "Bengaluru",
    language: "English",
    daily_budget: 500,
    duration_days: 30,
    bidding_strategy: "maximize_clicks",
    conversion_goal: "lead_form_submit",
    ad_groups: [
      {
        id: "ag-1",
        name: "Filter Coffee",
        keywords: [{ text: "filter coffee", match_type: "phrase" }],
      },
    ],
    negative_keywords: ["free"],
    responsive_search_ads: [
      {
        final_url: "https://brewbox.example.com/offer",
        display_path_1: "coffee",
        display_path_2: "roast",
        headlines: [
          { text: "Fresh Filter Coffee Beans", pinned_position: 1 },
          { text: "Order Specialty Roast Online", pinned_position: null },
          { text: "BrewBox Cafe Bengaluru", pinned_position: null },
        ],
        descriptions: ["Discover freshly roasted filter coffee delivered in Bengaluru."],
      },
    ],
    assets: {
      sitelinks: [
        { text: "Shop Beans", url: "https://brewbox.example.com/beans", description: "Single origin" },
      ],
      callouts: ["Free Delivery"],
    },
  }
}

describe("Responsive Search Ad & Assets Panels", () => {
  it("renders 10 headline slots, 4 description slots, live character counters, and pinning guide", () => {
    const onChange = vi.fn()
    render(<RsaEditorPanel state={buildBaseState()} onChange={onChange} />)

    expect(screen.getByLabelText("Headline 1")).toBeTruthy()
    expect(screen.getByLabelText("Headline 10")).toBeTruthy()
    expect(screen.getByLabelText("Description 1")).toBeTruthy()
    expect(screen.getByLabelText("Description 4")).toBeTruthy()
    expect(screen.getByText("25/30")).toBeTruthy()
    expect(screen.getByText(/Optional Headline Pinning/i)).toBeTruthy()
  })

  it("flags >30 char headline and disables RSA save button", () => {
    const state = buildBaseState()
    state.responsive_search_ads[0].headlines[0] = {
      text: "This Headline Definitely Exceeds Thirty Characters",
      pinned_position: null,
    }
    render(<RsaEditorPanel state={state} onChange={vi.fn()} />)

    expect(screen.getByText(/Exceeds 30 chars/i)).toBeTruthy()
    const saveBtn = screen.getByRole("button", { name: /Save RSA & Evaluate Quality/i }) as HTMLButtonElement
    expect(saveBtn.disabled).toBe(true)
  })

  it("rotates fictional Search ad preview combinations while honoring pinned headline 1", () => {
    render(<RsaEditorPanel state={buildBaseState()} onChange={vi.fn()} />)

    expect(screen.getByText(/Fictional Search Ad Preview \(Combination #1\)/i)).toBeTruthy()
    expect(screen.getByText(/Educational representation only/i)).toBeTruthy()
    expect(screen.getByText(/Fresh Filter Coffee Beans \| Order Specialty Roast Online/i)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /Next Combination/i }))
    expect(screen.getByText(/Fictional Search Ad Preview \(Combination #2\)/i)).toBeTruthy()
    expect(screen.getByText(/Fresh Filter Coffee Beans \| BrewBox Cafe Bengaluru/i)).toBeTruthy()
  })

  it("renders 8-item Ad Quality Checklist and relevance feedback", () => {
    render(<RsaEditorPanel state={buildBaseState()} onChange={vi.fn()} />)

    expect(screen.getByText(/10 headlines completed/i)).toBeTruthy()
    expect(screen.getByText(/4 descriptions completed/i)).toBeTruthy()
    expect(screen.getByText(/4 sitelink assets added/i)).toBeTruthy()
    expect(screen.getByText(/4 callout assets added/i)).toBeTruthy()
    expect(screen.getByText(/Does not guarantee real Google Ads approval/i)).toBeTruthy()
  })

  it("renders 4 sitelink slots and 4 callout slots in AdAssetsPanel", () => {
    const onChange = vi.fn()
    render(<AdAssetsPanel state={buildBaseState()} onChange={onChange} />)

    expect(screen.getByLabelText("Sitelink 1 text")).toBeTruthy()
    expect(screen.getByLabelText("Sitelink 4 text")).toBeTruthy()
    expect(screen.getByLabelText("Sitelink 4 URL")).toBeTruthy()
    expect(screen.getByLabelText("Callout 1")).toBeTruthy()
    expect(screen.getByLabelText("Callout 4")).toBeTruthy()
    expect(screen.getByText("1/4 sitelinks")).toBeTruthy()
    expect(screen.getByText("1/4 callouts")).toBeTruthy()
  })
})
