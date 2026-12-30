import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import { ToastProvider } from "@/components/ui/toast"
import { apiClient } from "@/services/apiClient"
import type { LandingPageAuditRecord } from "@/types/simulator"
import { LandingPageAuditPage } from "../LandingPageAuditPage"

vi.mock("@/app/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "u1", email: "student@example.com", full_name: "Kavya", role: "student" },
    logout: vi.fn(),
  }),
}))

const MOCK_AUDIT: LandingPageAuditRecord = {
  id: "audit-1",
  simulator_session_id: "sess-1",
  landing_page_url: "https://smilecare.example.com/consult",
  page_headline: "Expert Dental Implants Consultation",
  supporting_description: "Personalized care",
  product_service_details: "3D digital scan",
  main_cta: "Book Your Consultation",
  form_fields: ["Full Name", "Email"],
  trust_elements: ["4.9/5 Patient Reviews"],
  mobile_usability: { is_readable_small_screen: true },
  conversion_event: "booking_request",
  conversion_event_notes: "",
  self_assessment: {},
  overall_score: 65,
  is_manual_audit: true,
  created_at: "2026-12-30T12:00:00Z",
  evaluation: {
    is_manual_audit: true,
    disclaimer: "V1 performs a structured manual audit. No external web crawling is performed.",
    overall_score: 65,
    max_score: 100,
    rubric_explanation: "Overall score is the sum of weighted criterion scores.",
    criteria: [
      {
        criterion: "message_relevance",
        label: "Message Relevance",
        weight: 25,
        score: 10,
        student_response: {},
        feedback: "Improve alignment between ad promises and landing-page copy.",
        improvement_recommendation: "Mirror your primary ad headline.",
      },
    ],
    strong_areas: ["Mobile Experience"],
    weak_areas: ["Message Relevance"],
    priority_improvements: ["Align headline with ad copy."],
    campaign_message_match: {
      campaign_objective: "leads",
      keywords_checked: ["dental implants"],
      matched_keyword_terms: [],
      missing_keyword_terms: ["dental", "implants"],
      ad_headlines_checked: ["Free Consultation Today"],
      mismatches: [
        {
          type: "offer_mismatch",
          severity: "critical",
          message: "Message-match warning: Ad promises free offer but landing page promotes paid pricing.",
        },
      ],
      is_aligned: false,
    },
    conversion_tracking: {
      selected_event: "booking_request",
      selected_event_label: "Booking Request",
      is_meaningful_conversion: true,
      aligned_with_objective: true,
      page_visit_vs_conversion_note: "A page visit only counts an arrival; conversions track completed actions.",
      simulated_event_recorded: "sim_event:booking_request",
      is_simulated: true,
    },
    recommendations: [
      {
        priority: "critical",
        category: "Message Match",
        problem: "Ad promises free offer but landing page promotes paid pricing.",
        why_it_matters: "Visitors leave when the page contradicts the ad.",
        suggested_improvement: "Align your landing-page headline and offer terms.",
        expected_educational_impact: "Higher message relevance.",
      },
    ],
    data_sources: {
      student_entered_info: {},
      automated_checks: ["Message-match comparison"],
      simulated_recommendations: "Prioritised educational suggestions",
    },
  },
}

describe("LandingPageAuditPage", () => {
  it("submits manual landing-page audit and displays rubric score, message-match warning, and prioritised recommendations", async () => {
    vi.spyOn(apiClient, "getLandingPageAudits").mockResolvedValue({
      rubric: [],
      conversion_event_guide: {},
      audits: [],
    })
    const submitSpy = vi.spyOn(apiClient, "submitLandingPageAudit").mockResolvedValue(MOCK_AUDIT)

    render(
      <ToastProvider>
        <MemoryRouter>
          <LandingPageAuditPage />
        </MemoryRouter>
      </ToastProvider>
    )

    expect(screen.getByText(/Structured Manual Audit \(No External Crawling\)/i)).toBeTruthy()
    fireEvent.change(screen.getByLabelText("Landing-Page URL"), {
      target: { value: "https://smilecare.example.com/consult" },
    })
    fireEvent.change(screen.getByLabelText("Page Headline"), {
      target: { value: "Expert Dental Implants Consultation" },
    })
    fireEvent.change(screen.getByLabelText("Main CTA"), {
      target: { value: "Book Your Consultation" },
    })

    fireEvent.click(screen.getByRole("button", { name: /Run Landing-Page Evaluation/i }))

    await waitFor(() => expect(submitSpy).toHaveBeenCalled())
    expect(screen.getByText(/Evaluation Score: 65 \/ 100/i)).toBeTruthy()
    expect(screen.getByText(/Message-match warning/i)).toBeTruthy()
    expect(screen.getByText("CRITICAL")).toBeTruthy()
  })
})
