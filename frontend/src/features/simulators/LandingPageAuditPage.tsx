import { useEffect, useState } from "react"
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  FolderKanban,
  Globe,
  LayoutDashboard,
  LogOut,
  PlayCircle,
  ShieldCheck,
} from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/app/AuthContext"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { ProgressBar } from "@/components/ui/progress"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { AppLayout } from "@/layouts/AppLayout"
import { PageContainer } from "@/layouts/PageContainer"
import type { NavItem } from "@/layouts/Sidebar"
import { apiClient } from "@/services/apiClient"
import type { LandingPageAuditPayload, LandingPageAuditRecord } from "@/types/simulator"

const INITIAL_FORM: LandingPageAuditPayload = {
  landing_page_url: "",
  page_headline: "",
  supporting_description: "",
  product_service_details: "",
  main_cta: "",
  form_fields: ["Full Name", "Email", "Phone"],
  trust_elements: ["Customer Reviews", "Business Address & Phone"],
  mobile_usability: {
    is_readable_small_screen: true,
    important_actions_accessible: true,
    content_organized_clearly: true,
  },
  conversion_event: "form_submission",
  conversion_event_notes: "",
  self_assessment: {
    offer_is_clear: true,
    main_benefit_clear: true,
    explains_why_offer_matters: true,
    cta_visible_above_fold: true,
    contact_details_visible: true,
    form_purpose_clear: true,
    next_step_explained: true,
  },
}

const PRIORITY_VARIANT: Record<string, "error" | "warning" | "secondary" | "success"> = {
  critical: "error",
  high: "warning",
  medium: "secondary",
  low: "success",
}

export function LandingPageAuditPage() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState<LandingPageAuditPayload>(INITIAL_FORM)
  const [formFieldsText, setFormFieldsText] = useState(INITIAL_FORM.form_fields.join(", "))
  const [trustText, setTrustText] = useState(INITIAL_FORM.trust_elements.join(", "))
  const [audits, setAudits] = useState<LandingPageAuditRecord[]>([])
  const [activeAudit, setActiveAudit] = useState<LandingPageAuditRecord | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiClient.getLandingPageAudits()
        setAudits(res.audits)
        if (res.audits.length > 0) setActiveAudit(res.audits[0])
      } catch {
        // Ignore initial load error
      }
    }
    load()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})
    setSubmitting(true)
    try {
      const payload: LandingPageAuditPayload = {
        ...form,
        form_fields: formFieldsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        trust_elements: trustText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }
      const created = await apiClient.submitLandingPageAudit(payload)
      setActiveAudit(created)
      setAudits((prev) => [created, ...prev])
    } catch (err: unknown) {
      const eObj = err as { payload?: { validation_errors?: Record<string, string> }; message?: string }
      if (eObj?.payload?.validation_errors) {
        setErrors(eObj.payload.validation_errors)
      } else {
        setErrors({ general: eObj?.message || "Failed to evaluate landing page." })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const navItems: NavItem[] = [
    { label: "Dashboard", to: "/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: "Practice Brand", to: "/brand", icon: <Briefcase className="h-4 w-4" /> },
    { label: "Project Workspace", to: "/workspace", icon: <FolderKanban className="h-4 w-4" /> },
    { label: "Google Ads Simulator", to: "/simulators/google-ads", icon: <PlayCircle className="h-4 w-4" /> },
    { label: "Landing Page Audit", to: "/simulators/landing-page", icon: <Globe className="h-4 w-4" /> },
  ]

  return (
    <AppLayout
      navItems={navItems}
      breadcrumbs={[{ label: "Dashboard", to: "/dashboard" }, { label: "Landing Page Audit" }]}
      headerActions={
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            await logout()
            navigate("/login")
          }}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      }
    >
      <PageContainer
        title="Landing-Page Quality & Conversion Evaluation"
        description="Structured manual audit connecting your Google Ads campaign to your destination page."
      >
        <div className="space-y-6">
          <Alert variant="info" title="Structured Manual Audit (No External Crawling)">
            This V1 evaluator analyses the landing-page information you enter alongside your saved Google Ads campaign
            (objective, keywords, headlines, and descriptions). It does not crawl external websites.
          </Alert>

          <form onSubmit={handleSubmit} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">1. Landing-Page Information</CardTitle>
                <CardDescription>Enter the key details of your campaign destination page.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">Landing-Page URL *</label>
                  <Input
                    aria-label="Landing-Page URL"
                    value={form.landing_page_url}
                    placeholder="https://yourbrand.example.com/offer"
                    error={errors.landing_page_url}
                    onChange={(e) => setForm({ ...form, landing_page_url: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Page Headline *</label>
                  <Input
                    aria-label="Page Headline"
                    value={form.page_headline}
                    placeholder="e.g., Book Your Free Dental Consultation"
                    error={errors.page_headline}
                    onChange={(e) => setForm({ ...form, page_headline: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Main Call-to-Action (CTA) *</label>
                  <Input
                    aria-label="Main CTA"
                    value={form.main_cta}
                    placeholder="e.g., Book Free Consultation"
                    error={errors.main_cta}
                    onChange={(e) => setForm({ ...form, main_cta: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">Supporting Description</label>
                  <Textarea
                    aria-label="Supporting Description"
                    value={form.supporting_description}
                    placeholder="Describe the sub-headline and value proposition shown on the page..."
                    onChange={(e) => setForm({ ...form, supporting_description: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">Product / Service Details</label>
                  <Textarea
                    aria-label="Product or Service Details"
                    value={form.product_service_details}
                    placeholder="Key features, deliverables, pricing, or offer terms..."
                    onChange={(e) => setForm({ ...form, product_service_details: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Form Fields (comma-separated)</label>
                  <Input
                    aria-label="Form Fields"
                    value={formFieldsText}
                    placeholder="Full Name, Email, Phone"
                    onChange={(e) => setFormFieldsText(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Trust Elements (comma-separated)</label>
                  <Input
                    aria-label="Trust Elements"
                    value={trustText}
                    placeholder="Reviews, Certifications, Contact Info"
                    onChange={(e) => setTrustText(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">2. Mobile Usability &amp; Manual Quality Checks</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <Checkbox
                  label="Readable on small mobile screens"
                  checked={form.mobile_usability.is_readable_small_screen}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      mobile_usability: { ...form.mobile_usability, is_readable_small_screen: e.target.checked },
                    })
                  }
                />
                <Checkbox
                  label="Important actions accessible on mobile"
                  checked={form.mobile_usability.important_actions_accessible}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      mobile_usability: { ...form.mobile_usability, important_actions_accessible: e.target.checked },
                    })
                  }
                />
                <Checkbox
                  label="Content organised clearly"
                  checked={form.mobile_usability.content_organized_clearly}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      mobile_usability: { ...form.mobile_usability, content_organized_clearly: e.target.checked },
                    })
                  }
                />
                <Checkbox
                  label="CTA is visible above the fold"
                  checked={form.self_assessment.cta_visible_above_fold}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      self_assessment: { ...form.self_assessment, cta_visible_above_fold: e.target.checked },
                    })
                  }
                />
                <Checkbox
                  label="Contact / business details visible"
                  checked={form.self_assessment.contact_details_visible}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      self_assessment: { ...form.self_assessment, contact_details_visible: e.target.checked },
                    })
                  }
                />
                <Checkbox
                  label="Form purpose & next step explained"
                  checked={form.self_assessment.next_step_explained}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      self_assessment: {
                        ...form.self_assessment,
                        form_purpose_clear: e.target.checked,
                        next_step_explained: e.target.checked,
                      },
                    })
                  }
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">3. Conversion Tracking Education</CardTitle>
                <CardDescription>
                  A page visit only counts an arrival; select a meaningful business conversion event to record in the
                  simulator.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Primary Conversion Event</label>
                  <Select
                    aria-label="Primary Conversion Event"
                    value={form.conversion_event}
                    onChange={(e) => setForm({ ...form, conversion_event: e.target.value })}
                    options={[
                      { label: "Form Submission", value: "form_submission" },
                      { label: "Purchase", value: "purchase" },
                      { label: "Booking Request", value: "booking_request" },
                      { label: "Qualified Lead", value: "qualified_lead" },
                      { label: "Phone / WhatsApp Click", value: "phone_call_click" },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Conversion Notes (optional)</label>
                  <Input
                    value={form.conversion_event_notes || ""}
                    placeholder="e.g., Fires on /thank-you confirmation"
                    onChange={(e) => setForm({ ...form, conversion_event_notes: e.target.value })}
                  />
                </div>
              </CardContent>
            </Card>

            {errors.general && <p className="text-xs text-red-600">{errors.general}</p>}

            <Button type="submit" disabled={submitting}>
              {submitting ? "Evaluating..." : "Run Landing-Page Evaluation"}
            </Button>
          </form>

          {activeAudit && (
            <div className="space-y-6 border-t pt-6">
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">
                        Evaluation Score: {activeAudit.overall_score} / {activeAudit.evaluation.max_score}
                      </CardTitle>
                      <CardDescription>{activeAudit.evaluation.rubric_explanation}</CardDescription>
                    </div>
                    <Badge variant={activeAudit.overall_score >= 70 ? "success" : "warning"}>
                      {activeAudit.overall_score >= 70 ? "Strong Readiness" : "Needs Optimisation"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ProgressBar value={activeAudit.overall_score} max={100} />

                  <div className="grid gap-3 sm:grid-cols-2">
                    {activeAudit.evaluation.criteria.map((c) => (
                      <div key={c.criterion} className="rounded-lg border p-3 text-xs">
                        <div className="flex items-center justify-between font-semibold">
                          <span>{c.label}</span>
                          <span>
                            {c.score} / {c.weight}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-600">{c.feedback}</p>
                        <p className="mt-1 text-slate-500">Tip: {c.improvement_recommendation}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-lg border bg-emerald-50/60 p-3">
                      <p className="font-semibold text-emerald-800">Strong Areas</p>
                      <p className="mt-1 text-emerald-700">
                        {activeAudit.evaluation.strong_areas.length > 0
                          ? activeAudit.evaluation.strong_areas.join(", ")
                          : "None yet — follow priority improvements below."}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-amber-50/60 p-3">
                      <p className="font-semibold text-amber-900">Weak Areas</p>
                      <p className="mt-1 text-amber-800">
                        {activeAudit.evaluation.weak_areas.length > 0
                          ? activeAudit.evaluation.weak_areas.join(", ")
                          : "No weak criteria detected."}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Campaign Message-Match Analysis */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    {activeAudit.evaluation.campaign_message_match.is_aligned ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                    )}
                    Campaign Message-Match Analysis
                  </CardTitle>
                  <CardDescription>
                    Campaign objective: {activeAudit.evaluation.campaign_message_match.campaign_objective}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {activeAudit.evaluation.campaign_message_match.mismatches.length === 0 ? (
                    <Alert variant="success" title="Aligned">
                      Your landing-page headline, offer, and CTA align with your Google Ads campaign.
                    </Alert>
                  ) : (
                    activeAudit.evaluation.campaign_message_match.mismatches.map((m, idx) => (
                      <Alert key={idx} variant="warning" title={`Mismatch (${m.severity})`}>
                        {m.message}
                      </Alert>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Conversion Tracking & Prioritised Recommendations */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ShieldCheck className="h-4 w-4 text-blue-600" />
                    Prioritised Optimisation Recommendations &amp; Conversion Event
                  </CardTitle>
                  <CardDescription>
                    Simulated conversion event:{" "}
                    <strong>{activeAudit.evaluation.conversion_tracking.selected_event_label}</strong> ·{" "}
                    {activeAudit.evaluation.conversion_tracking.page_visit_vs_conversion_note}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {activeAudit.evaluation.recommendations.map((rec, idx) => (
                    <div key={idx} className="rounded-lg border p-3 text-xs space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={PRIORITY_VARIANT[rec.priority] || "secondary"}>
                          {rec.priority.toUpperCase()}
                        </Badge>
                        <span className="font-semibold">{rec.category}</span>
                      </div>
                      <p><strong>Problem:</strong> {rec.problem}</p>
                      <p><strong>Why it matters:</strong> {rec.why_it_matters}</p>
                      <p><strong>Suggested improvement:</strong> {rec.suggested_improvement}</p>
                      <p className="text-slate-500"><strong>Expected impact:</strong> {rec.expected_educational_impact}</p>
                    </div>
                  ))}
                  <p className="text-[11px] text-slate-500">{activeAudit.evaluation.disclaimer}</p>
                </CardContent>
              </Card>
            </div>
          )}

          {audits.length > 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Previous Audits ({audits.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {audits.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setActiveAudit(a)}
                    className="flex w-full items-center justify-between rounded border px-3 py-2 text-left hover:bg-slate-50"
                  >
                    <span>{a.page_headline} ({a.landing_page_url})</span>
                    <Badge variant={a.overall_score >= 70 ? "success" : "warning"}>{a.overall_score}/100</Badge>
                  </button>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </PageContainer>
    </AppLayout>
  )
}
