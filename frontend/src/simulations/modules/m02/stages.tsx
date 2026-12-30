import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DecisionPanel, ExpandablePanel, ScenarioCard, SimCheckbox, SimMultiSelect, SimNumberInput, SimSelect, SimSlider, SimTextInput } from "../../components/controls"
import type { BusinessScenarioInfo } from "../../types"

export interface M02Inputs {
  scenario_slug?: string
  website_purpose?: string; website_type?: string; target_audience_website?: string
  required_functionality?: string[]; success_criteria?: string
  architecture?: string; domain_name?: string; hosting_type?: string; https_enabled?: boolean
  sitemap_pages?: { title: string; parent: string; in_navigation: boolean }[]
  design?: { sections?: string[]; color_scheme?: string; typography?: string; layout?: string; navigation_placement?: string }
  landing_sections?: { type: string; content: string }[]
  hero_headline?: string; cta_text?: string; form_fields?: string[]
  homepage_headline?: string; homepage_description?: string; about_section?: string
  product_descriptions?: string; faq_answers?: string[]
  page_title?: string; meta_description?: string; url_slug?: string; alt_text_enabled?: boolean
  accessibility_checks?: string[]; mobile_speed_score?: number; responsive_enabled?: boolean
  audit_scores?: Record<string, number>; improvements?: string[]
  website_summary?: string; launch_checklist?: string[]; maintenance_plan?: string
  available_budget?: number
  [k: string]: unknown
}

const LANDING_TYPES = ["hero", "headline", "supporting_description", "main_image", "value_proposition", "benefits",
  "product_information", "testimonials", "social_proof", "pricing_offer", "faq", "lead_form", "cta_section", "footer"]

export function TextList({ label, values, onChange }: { label: string; values: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState("")
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <ul className="list-disc pl-5 text-sm">{values.map((v, i) => <li key={`${v}-${i}`}>{v}</li>)}</ul>
      <div className="flex gap-2">
        <Input aria-label={`New ${label}`} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <Button type="button" size="sm" variant="outline" disabled={!draft.trim()}
          onClick={() => { onChange([...values, draft.trim()]); setDraft("") }}>Add</Button>
      </div>
    </div>
  )
}

export function Stage1Requirements({ inputs, onChange, scenarios }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void; scenarios: BusinessScenarioInfo[] }) {
  const scen = scenarios.find((s) => s.slug === inputs.scenario_slug) ?? scenarios[0]
  return (
    <div className="space-y-4">
      {scenarios.length > 1 && (
        <SimSelect id="m02-scenario" label="Assigned business scenario (from Module 01)" value={inputs.scenario_slug ?? scen?.slug ?? ""}
          options={scenarios.map((s) => s.slug)} onChange={(slug) => onChange({ scenario_slug: slug })} />
      )}
      {scen && (
        <ScenarioCard title={`${scen.business_name} — ${scen.industry ?? ""}`} description={scen.description ?? ""}>
          <p><strong>Products/services:</strong> {(scen.products_services ?? []).join(" · ")}</p>
          <p><strong>Audience:</strong> {typeof scen.target_audience === "object" ? JSON.stringify(scen.target_audience) : ""}</p>
          <p><strong>Objectives:</strong> {(scen.objectives ?? []).join(" · ")}</p>
          <p><strong>Challenges:</strong> {(scen.challenges ?? []).join(" · ")}</p>
        </ScenarioCard>
      )}
      <DecisionPanel title="Primary website purpose"
        options={["lead_generation", "online_sales", "information", "engagement", "booking_enquiries", "brand_presentation"]}
        value={inputs.website_purpose ?? ""} onChange={(v) => onChange({ website_purpose: v })} />
      <div className="grid gap-4 md:grid-cols-2">
        <SimTextInput id="website_type" label="Required website type" value={inputs.website_type ?? ""} onChange={(v) => onChange({ website_type: v })} />
        <SimTextInput id="target_audience_website" label="Website target audience" value={inputs.target_audience_website ?? ""} onChange={(v) => onChange({ target_audience_website: v })} />
      </div>
      <SimMultiSelect label="Essential functionality" options={["Online catalogue", "Booking/enquiry form", "Secure payments", "Blog", "Live chat", "Customer accounts"]}
        values={inputs.required_functionality ?? []} onChange={(v) => onChange({ required_functionality: v })} />
      <SimTextInput id="success_criteria" label="Website success criteria" value={inputs.success_criteria ?? ""} onChange={(v) => onChange({ success_criteria: v })} />
    </div>
  )
}

export function Stage2Architecture({ inputs, onChange }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void }) {
  return (
    <div className="space-y-4">
      <DecisionPanel title="Website architecture" options={["brochure_cms", "wordpress_cms", "custom_frontend_backend", "ecommerce_platform", "saas_web_app"]}
        value={inputs.architecture ?? ""} onChange={(v) => onChange({ architecture: v })} />
      <div className="grid gap-4 md:grid-cols-2">
        <SimTextInput id="domain_name" label="Fictional domain name" hint="Teaching only — no real purchase needed" value={inputs.domain_name ?? ""} onChange={(v) => onChange({ domain_name: v })} />
        <SimSelect id="hosting_type" label="Hosting category" value={inputs.hosting_type ?? "shared"} options={["shared", "vps", "cloud", "managed_cms"]}
          onChange={(v) => onChange({ hosting_type: v })} />
      </div>
      <SimCheckbox id="https_enabled" label="HTTPS / SSL enabled (required for production)" checked={Boolean(inputs.https_enabled)}
        onChange={(v) => onChange({ https_enabled: v })} />
      <ExpandablePanel title="How frontend and backend communicate" defaultOpen>
        <p>The browser (frontend) sends requests to the server (backend), which reads/writes the database and returns pages/data. DNS maps your domain to the hosting server; HTTPS encrypts that traffic. A CMS generates pages from templates + database content.</p>
      </ExpandablePanel>
    </div>
  )
}

export function Stage3Sitemap({ inputs, onChange }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void }) {
  const pages = inputs.sitemap_pages ?? []
  const setPage = (i: number, patch: Partial<{ title: string; parent: string; in_navigation: boolean }>) =>
    onChange({ sitemap_pages: pages.map((p, x) => (x === i ? { ...p, ...patch } : p)) })
  return (
    <div className="space-y-3">
      {pages.map((p, i) => (
        <div key={i} className="grid items-end gap-2 rounded border p-3 md:grid-cols-4">
          <SimTextInput id={`page-${i}`} label="Page title" value={p.title} onChange={(v) => setPage(i, { title: v })} />
          <SimTextInput id={`page-parent-${i}`} label="Parent page (blank = top level)" value={p.parent} onChange={(v) => setPage(i, { parent: v })} />
          <SimCheckbox id={`page-nav-${i}`} label="In main navigation" checked={p.in_navigation} onChange={(v) => setPage(i, { in_navigation: v })} />
          <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${p.title || "page"}`}
            onClick={() => onChange({ sitemap_pages: pages.filter((_, x) => x !== i) })}>Remove</Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-1">
        {["Home", "About", "Products", "Services", "Contact", "Blog", "FAQ", "Pricing"].filter((t) => !pages.some((p) => p.title === t)).map((t) => (
          <Button key={t} type="button" size="sm" variant="outline"
            onClick={() => onChange({ sitemap_pages: [...pages, { title: t, parent: "", in_navigation: true }] })}>+ {t}</Button>
        ))}
        <Button type="button" size="sm" variant="outline"
          onClick={() => onChange({ sitemap_pages: [...pages, { title: "", parent: "", in_navigation: false }] })}>+ Custom page</Button>
      </div>
    </div>
  )
}

const PALETTES: Record<string, { bg: string; accent: string }> = {
  "Maroon + Gold": { bg: "#7f1d1d", accent: "#d97706" },
  "Ocean Blue + White": { bg: "#1e3a8a", accent: "#2563eb" },
  "Forest + Cream": { bg: "#14532d", accent: "#84cc16" },
  "Charcoal + Lime": { bg: "#111827", accent: "#84cc16" },
}

export function DesignPreview({ design, headline }: { design: M02Inputs["design"]; headline?: string }) {
  const palette = PALETTES[design?.color_scheme ?? ""] ?? PALETTES["Ocean Blue + White"]
  const nav = (design?.sections ?? []).includes("navigation")
  return (
    <div className="overflow-hidden rounded border" aria-label="Website design preview">
      <div style={{ backgroundColor: palette.bg }} className="flex items-center justify-between px-4 py-3 text-white">
        <span className="font-bold">{headline || "Business name"}</span>
        {nav && <span className="flex gap-3 text-sm"><span>Home</span><span>Products</span><span>Contact</span></span>}
      </div>
      <div className="space-y-2 px-4 py-6 text-center">
        <p className="text-lg font-semibold">{headline || "Hero headline"}</p>
        <p className="mx-auto h-3 max-w-sm rounded bg-slate-200" />
        <p className="mx-auto h-3 max-w-xs rounded bg-slate-200" />
        <span style={{ backgroundColor: palette.accent }} className="inline-block rounded px-4 py-1 text-sm text-white">{design?.layout ? "Call to action" : "Button"}</span>
      </div>
      <div style={{ backgroundColor: palette.bg }} className="px-4 py-2 text-center text-xs text-white">Footer · {design?.typography || "Typography"}</div>
    </div>
  )
}

export function Stage4Design({ inputs, onChange }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void }) {
  const design = inputs.design ?? {}
  const set = (patch: Partial<NonNullable<M02Inputs["design"]>>) => onChange({ design: { ...design, ...patch } })
  return (
    <div className="space-y-4">
      <SimMultiSelect label="Configured sections" options={["header", "navigation", "hero", "content", "footer"]}
        values={design.sections ?? []} onChange={(v) => set({ sections: v })} />
      <div className="grid gap-4 md:grid-cols-2">
        <SimSelect id="color_scheme" label="Colour scheme" value={design.color_scheme ?? "Ocean Blue + White"} options={Object.keys(PALETTES)} onChange={(v) => set({ color_scheme: v })} />
        <SimSelect id="typography" label="Typography category" value={design.typography ?? "Sans headings + serif body"} options={["Sans headings + serif body", "All sans-serif", "All serif"]} onChange={(v) => set({ typography: v })} />
        <SimSelect id="layout" label="Layout" value={design.layout ?? "Mobile-first single column"} options={["Mobile-first single column", "Desktop multi-column", "Hybrid responsive grid"]} onChange={(v) => set({ layout: v })} />
        <SimSelect id="navigation_placement" label="Navigation placement" value={design.navigation_placement ?? "Sticky top header"} options={["Sticky top header", "Side menu", "Footer-only links"]} onChange={(v) => set({ navigation_placement: v })} />
      </div>
      <p className="text-sm font-medium">Live preview (updates from your configuration)</p>
      <DesignPreview design={{ ...design, color_scheme: design.color_scheme ?? "Ocean Blue + White" }} headline={inputs.homepage_headline} />
    </div>
  )
}

export function LandingPreview({ inputs }: { inputs: M02Inputs }) {
  const sections = inputs.landing_sections ?? []
  return (
    <div className="space-y-2 rounded border p-4" aria-label="Landing page preview">
      <p className="text-xs font-medium uppercase text-slate-400">Landing page preview — your sections in order</p>
      {sections.length === 0 && <p className="text-sm text-slate-400">Add sections to see the preview.</p>}
      {sections.map((s, i) => (
        <div key={i} className={s.type === "cta_section" || s.type === "hero" ? "rounded bg-blue-600 px-3 py-3 text-center text-white" : "rounded bg-slate-50 px-3 py-2 text-sm"}>
          <p className="text-xs uppercase text-slate-400">{s.type}</p>
          <p>{s.content || (s.type === "lead_form" ? `Form: ${(inputs.form_fields ?? []).join(", ")}` : "—")}</p>
          {(s.type === "hero" || s.type === "cta_section") && inputs.cta_text && (
            <span className="mt-1 inline-block rounded bg-white px-3 py-1 text-sm font-medium text-blue-700">{inputs.cta_text}</span>)}
        </div>
      ))}
    </div>
  )
}

export function Stage5Landing({ inputs, onChange }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void }) {
  const sections = inputs.landing_sections ?? []
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= sections.length) return
    const next = [...sections]; [next[i], next[j]] = [next[j], next[i]]; onChange({ landing_sections: next })
  }
  return (
    <div className="space-y-4">
      <SimTextInput id="hero_headline" label="Hero headline" value={inputs.hero_headline ?? ""} onChange={(v) => onChange({ hero_headline: v })} />
      <div className="space-y-2">
        {sections.map((s, i) => (
          <div key={i} className="grid items-end gap-2 rounded border p-3 md:grid-cols-[1fr_auto]">
            <SimTextInput id={`sec-${i}`} label={`Section ${i + 1}: ${s.type}`} value={s.content}
              onChange={(v) => onChange({ landing_sections: sections.map((x, xi) => (xi === i ? { ...x, content: v } : x)) })} />
            <div className="flex gap-1">
              <Button type="button" size="sm" variant="outline" aria-label={`Move ${s.type} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
              <Button type="button" size="sm" variant="outline" aria-label={`Move ${s.type} down`} disabled={i === sections.length - 1} onClick={() => move(i, 1)}>↓</Button>
              <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${s.type}`}
                onClick={() => onChange({ landing_sections: sections.filter((_, xi) => xi !== i) })}>✕</Button>
            </div>
          </div>
        ))}
        <div className="flex flex-wrap gap-1">
          {LANDING_TYPES.filter((t) => !sections.some((s) => s.type === t)).map((t) => (
            <Button key={t} type="button" size="sm" variant="outline"
              onClick={() => onChange({ landing_sections: [...sections, { type: t, content: "" }] })}>+ {t}</Button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <SimTextInput id="cta_text" label="CTA button text" hint="Benefit-led, not 'Submit'" value={inputs.cta_text ?? ""} onChange={(v) => onChange({ cta_text: v })} />
        <TextList label="Lead form fields (aim <= 3)" values={inputs.form_fields ?? []} onChange={(v) => onChange({ form_fields: v })} />
      </div>
      <LandingPreview inputs={inputs} />
    </div>
  )
}

export function Stage6Content({ inputs, onChange }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void }) {
  return (
    <div className="space-y-4">
      <SimTextInput id="homepage_headline" label="Homepage headline" value={inputs.homepage_headline ?? ""} onChange={(v) => onChange({ homepage_headline: v })} />
      <SimTextInput id="homepage_description" label="Homepage description" value={inputs.homepage_description ?? ""} onChange={(v) => onChange({ homepage_description: v })} />
      <SimTextInput id="about_section" label="About section" value={inputs.about_section ?? ""} onChange={(v) => onChange({ about_section: v })} />
      <SimTextInput id="product_descriptions" label="Product/service descriptions" value={inputs.product_descriptions ?? ""} onChange={(v) => onChange({ product_descriptions: v })} />
      <TextList label="FAQ answers" values={inputs.faq_answers ?? []} onChange={(v) => onChange({ faq_answers: v })} />
    </div>
  )
}

export function Stage7Seo({ inputs, onChange }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void }) {
  const title = inputs.page_title ?? ""; const meta = inputs.meta_description ?? ""
  return (
    <div className="space-y-4">
      <SimTextInput id="page_title" label={`Title tag (${title.length}/60)`} value={title} onChange={(v) => onChange({ page_title: v })} />
      <SimTextInput id="meta_description" label={`Meta description (${meta.length}/155)`} value={meta} onChange={(v) => onChange({ meta_description: v })} />
      <div className="rounded border bg-slate-50 p-3 text-sm">
        <p className="font-medium text-blue-700">{title || "Page title preview"}</p>
        <p className="text-green-700">example.com/{inputs.url_slug || "…"}</p>
        <p className="text-slate-600">{meta || "Meta description preview…"}</p>
      </div>
      <SimTextInput id="url_slug" label="URL slug" value={inputs.url_slug ?? ""} onChange={(v) => onChange({ url_slug: v })} />
      <SimCheckbox id="alt_text_enabled" label="Alt text planned for all images" checked={Boolean(inputs.alt_text_enabled)}
        onChange={(v) => onChange({ alt_text_enabled: v })} />
    </div>
  )
}

export function Stage8Performance({ inputs, onChange }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void }) {
  return (
    <div className="space-y-4">
      <SimMultiSelect label="Accessibility checks planned" options={["alt_text", "color_contrast", "keyboard_navigation", "form_labels", "responsive_layout"]}
        values={inputs.accessibility_checks ?? []} onChange={(v) => onChange({ accessibility_checks: v })} />
      <SimSlider id="mobile_speed_score" label="Mobile PageSpeed target (0-100)" min={0} max={100} value={inputs.mobile_speed_score ?? 50}
        onChange={(v) => onChange({ mobile_speed_score: v })} />
      <SimCheckbox id="responsive_enabled" label="Responsive, mobile-first layout" checked={Boolean(inputs.responsive_enabled)}
        onChange={(v) => onChange({ responsive_enabled: v })} />
      <SimNumberInput id="perf" label="Illustrative load time budget (seconds)" value={3} onChange={() => undefined} />
    </div>
  )
}

export function Stage9Cro({ inputs, onChange }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void }) {
  const scores = inputs.audit_scores ?? {}
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Audit <strong>your own</strong> landing page (0–10), then list fixes.</p>
      {["headline", "cta", "form", "mobile", "trust"].map((k) => (
        <SimSlider key={k} id={`audit-${k}`} label={k} min={0} max={10} value={scores[k] ?? 5}
          onChange={(v) => onChange({ audit_scores: { ...scores, [k]: v } })} />
      ))}
      <TextList label="Prioritised improvements" values={inputs.improvements ?? []} onChange={(v) => onChange({ improvements: v })} />
      <LandingPreview inputs={inputs} />
    </div>
  )
}

export function Stage10Integrated({ inputs, onChange }: { inputs: M02Inputs; onChange: (p: Partial<M02Inputs>) => void }) {
  return (
    <div className="space-y-4">
      <TextList label="Launch checklist" values={inputs.launch_checklist ?? []} onChange={(v) => onChange({ launch_checklist: v })} />
      <SimTextInput id="maintenance_plan" label="Maintenance / update plan" value={inputs.maintenance_plan ?? ""} onChange={(v) => onChange({ maintenance_plan: v })} />
      <label htmlFor="website_summary" className="text-sm font-medium">Integrated website &amp; landing-page summary</label>
      <textarea id="website_summary" rows={5} value={inputs.website_summary ?? ""}
        onChange={(e) => onChange({ website_summary: e.target.value })}
        className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        placeholder="Connect requirements, architecture, sitemap, design, landing page, SEO, performance and CRO into one launch-ready summary…" />
    </div>
  )
}
