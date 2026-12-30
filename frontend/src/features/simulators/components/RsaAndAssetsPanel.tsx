import { useMemo, useState } from "react"
import { CheckCircle2, Circle, Eye, Info, Pin, RefreshCw, Sparkles, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { apiClient } from "@/services/apiClient"
import type {
  AdQualityFeedback,
  GoogleAdsCampaignState,
  RsaHeadlineItem,
  SitelinkItem,
} from "@/types/simulator"

const CTA_TERMS = ["book", "get", "start", "join", "learn", "order", "try", "claim", "shop", "call", "visit", "download"]
const UNSUPPORTED_CLAIMS = ["#1", "number 1", "best in the world", "100% guaranteed", "miracle", "instant cure"]

function toHeadlineItems(raw: (string | RsaHeadlineItem)[], targetCount = 10): RsaHeadlineItem[] {
  const normalized: RsaHeadlineItem[] = raw.map((item) =>
    typeof item === "string"
      ? { text: item, pinned_position: null }
      : { text: item.text ?? "", pinned_position: item.pinned_position ?? null }
  )
  while (normalized.length < targetCount) {
    normalized.push({ text: "", pinned_position: null })
  }
  return normalized
}

function toDescriptions(raw: string[], targetCount = 4): string[] {
  const next = [...raw]
  while (next.length < targetCount) next.push("")
  return next
}

function toSitelinkItems(raw: (string | SitelinkItem)[], targetCount = 4): SitelinkItem[] {
  const normalized: SitelinkItem[] = raw.map((item) =>
    typeof item === "string" ? { text: item, url: "", description: "" } : { text: item.text ?? "", url: item.url ?? "", description: item.description ?? "" }
  )
  while (normalized.length < targetCount) {
    normalized.push({ text: "", url: "", description: "" })
  }
  return normalized
}

function toCallouts(raw: string[], targetCount = 4): string[] {
  const next = [...raw]
  while (next.length < targetCount) next.push("")
  return next
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim())
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}

function computeLocalQualityFeedback(state: GoogleAdsCampaignState): AdQualityFeedback {
  const rsa = state.responsive_search_ads[0] ?? { headlines: [], descriptions: [] }
  const finalUrl = (rsa.final_url || state.landing_page_url || "").trim()
  const headlines = toHeadlineItems(rsa.headlines, 0)
    .map((h) => h.text.trim())
    .filter(Boolean)
  const descriptions = rsa.descriptions.map((d) => d.trim()).filter(Boolean)
  const sitelinks = state.assets.sitelinks
    .map((s) => (typeof s === "string" ? s.trim() : s.text.trim()))
    .filter(Boolean)
  const callouts = state.assets.callouts.map((c) => c.trim()).filter(Boolean)

  const fullText = [...headlines, ...descriptions].join(" ").toLowerCase()
  const hasCta = CTA_TERMS.some((cta) => fullText.includes(cta))
  const kwTokens = new Set(
    state.ad_groups
      .flatMap((ag) => ag.keywords.map((k) => k.text.toLowerCase()))
      .flatMap((k) => k.split(/\s+/))
      .filter((w) => w.length > 2)
  )
  const hasKw = kwTokens.size > 0 && Array.from(kwTokens).some((t) => fullText.includes(t))
  const charLimitsOk = headlines.every((h) => h.length <= 30) && descriptions.every((d) => d.length <= 90)

  const recommendations: string[] = []
  if (headlines.length < 10) recommendations.push(`Add ${10 - headlines.length} more headline(s) to reach the 10-headline assignment goal.`)
  if (descriptions.length < 4) recommendations.push(`Add ${4 - descriptions.length} more description(s) to reach 4 descriptions.`)
  if (!hasCta) recommendations.push("Include a clear Call-to-Action (e.g., 'Book Now', 'Get Free Trial', 'Learn More').")
  if (kwTokens.size > 0 && !hasKw) recommendations.push("Include at least one of your target ad group keywords inside your headlines.")
  if (new Set(headlines.map((h) => h.toLowerCase())).size < headlines.length) recommendations.push("Remove duplicate or repetitive headlines.")
  if (UNSUPPORTED_CLAIMS.some((c) => fullText.includes(c))) recommendations.push("Avoid unsupported superlative claims like '#1' or '100% guaranteed'.")

  return {
    checklist: {
      required_headlines_completed: headlines.length >= 10,
      required_descriptions_completed: descriptions.length >= 4,
      character_limits_respected: charLimitsOk,
      landing_page_url_provided: isValidHttpUrl(finalUrl),
      clear_cta_included: hasCta,
      relevant_keywords_included: hasKw,
      four_sitelinks_added: sitelinks.length >= 4,
      four_callouts_added: callouts.length >= 4,
    },
    recommendations,
    disclaimer: "Educational relevance feedback only. Does not guarantee real Google Ads approval or Quality Score.",
  }
}

export function RsaEditorPanel({
  state,
  onChange,
  fieldErrors = {},
}: {
  state: GoogleAdsCampaignState
  onChange: (next: GoogleAdsCampaignState) => void
  fieldErrors?: Record<string, string>
}) {
  const rsa = state.responsive_search_ads[0] ?? {
    final_url: state.landing_page_url || "",
    display_path_1: "",
    display_path_2: "",
    headlines: [],
    descriptions: [],
  }
  const finalUrl = rsa.final_url ?? state.landing_page_url ?? ""
  const displayPath1 = rsa.display_path_1 ?? ""
  const displayPath2 = rsa.display_path_2 ?? ""
  const headlines = toHeadlineItems(rsa.headlines, 10)
  const descriptions = toDescriptions(rsa.descriptions, 4)

  const [comboIdx, setComboIdx] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({})
  const [serverFeedback, setServerFeedback] = useState<AdQualityFeedback | null>(null)

  const updateRsa = (patch: Partial<typeof rsa>) => {
    const nextRsa = {
      final_url: finalUrl,
      display_path_1: displayPath1,
      display_path_2: displayPath2,
      headlines,
      descriptions,
      ...patch,
    }
    onChange({
      ...state,
      landing_page_url: nextRsa.final_url ?? state.landing_page_url,
      responsive_search_ads: [nextRsa],
    })
  }

  const hasCharLimitViolation =
    headlines.some((h) => h.text.length > 30) ||
    descriptions.some((d) => d.length > 90) ||
    displayPath1.length > 15 ||
    displayPath2.length > 15

  const handleSaveRsa = async () => {
    setSaveMessage(null)
    setSaveErrors({})
    if (hasCharLimitViolation) {
      setSaveErrors({ char_limit: "Fix character limit violations before saving your Responsive Search Ad." })
      return
    }
    setSaving(true)
    try {
      const res = await apiClient.saveGoogleAdsRsa({
        final_url: finalUrl,
        display_path_1: displayPath1,
        display_path_2: displayPath2,
        headlines: headlines.filter((h) => h.text.trim()),
        descriptions: descriptions.filter((d) => d.trim()),
        strict_counts: true,
      })
      setServerFeedback(res.quality_feedback)
      setSaveMessage("Responsive Search Ad saved and evaluated.")
    } catch (err: unknown) {
      const e = err as { payload?: { validation_errors?: Record<string, string> }; message?: string }
      if (e?.payload?.validation_errors) {
        setSaveErrors(e.payload.validation_errors)
      } else {
        setSaveErrors({ general: e?.message || "Could not save Responsive Search Ad." })
      }
    } finally {
      setSaving(false)
    }
  }

  const feedback = serverFeedback ?? computeLocalQualityFeedback(state)
  const nonEmptyHeadlines = headlines.filter((h) => h.text.trim())
  const nonEmptyDescriptions = descriptions.filter((d) => d.trim())

  const previewData = useMemo(() => {
    let domain = "example.com"
    if (isValidHttpUrl(finalUrl)) {
      domain = new URL(finalUrl).host
    }
    const displayUrl = `${domain}${displayPath1 ? `/${displayPath1}` : ""}${displayPath2 ? `/${displayPath2}` : ""}`
    const pinned: Record<number, string> = {}
    for (const h of nonEmptyHeadlines) {
      if (h.pinned_position) pinned[h.pinned_position] = h.text.trim()
    }
    const chosenH: string[] = []
    for (const pos of [1, 2, 3]) {
      if (pinned[pos]) {
        chosenH.push(pinned[pos])
      } else if (nonEmptyHeadlines.length > 0) {
        chosenH.push(nonEmptyHeadlines[(comboIdx + pos - 1) % nonEmptyHeadlines.length].text.trim())
      }
    }
    const chosenD: string[] = []
    if (nonEmptyDescriptions.length > 0) {
      chosenD.push(nonEmptyDescriptions[comboIdx % nonEmptyDescriptions.length])
      if (nonEmptyDescriptions.length > 1) {
        chosenD.push(nonEmptyDescriptions[(comboIdx + 1) % nonEmptyDescriptions.length])
      }
    }
    return {
      websiteName: state.practice_brand_name || domain,
      displayUrl,
      chosenH,
      chosenD,
    }
  }, [finalUrl, displayPath1, displayPath2, nonEmptyHeadlines, nonEmptyDescriptions, comboIdx, state.practice_brand_name])

  const checklistRows = [
    { key: "required_headlines_completed", label: "10 headlines completed" },
    { key: "required_descriptions_completed", label: "4 descriptions completed" },
    { key: "character_limits_respected", label: "Character limits respected (30 / 90)" },
    { key: "landing_page_url_provided", label: "Valid landing-page Final URL provided" },
    { key: "clear_cta_included", label: "Clear Call-to-Action (CTA) included" },
    { key: "relevant_keywords_included", label: "Target keywords included in ad copy" },
    { key: "four_sitelinks_added", label: "4 sitelink assets added" },
    { key: "four_callouts_added", label: "4 callout assets added" },
  ] as const

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <label className="mb-1 block text-sm font-medium">Final URL</label>
          <Input
            value={finalUrl}
            placeholder="https://yourbrand.example.com/offer"
            error={saveErrors.final_url || fieldErrors.landing_page_url}
            onChange={(e) => updateRsa({ final_url: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Display Path 1 (max 15)</label>
          <Input
            value={displayPath1}
            placeholder="coffee"
            error={saveErrors.display_path_1}
            onChange={(e) => updateRsa({ display_path_1: e.target.value })}
          />
          <span className={`text-xs ${displayPath1.length > 15 ? "font-semibold text-red-600" : "text-slate-400"}`}>
            {displayPath1.length}/15
          </span>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Display Path 2 (max 15)</label>
          <Input
            value={displayPath2}
            placeholder="bengaluru"
            error={saveErrors.display_path_2}
            onChange={(e) => updateRsa({ display_path_2: e.target.value })}
          />
          <span className={`text-xs ${displayPath2.length > 15 ? "font-semibold text-red-600" : "text-slate-400"}`}>
            {displayPath2.length}/15
          </span>
        </div>
      </div>

      <Alert variant="info" title="Optional Headline Pinning (Educational Guide)">
        <div className="flex items-start gap-2 text-xs text-slate-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p>
            <strong>Pinning</strong> locks a headline to Position 1, 2, or 3 so it always appears there (useful for brand
            names or legal disclaimers). Pinning is <strong>optional</strong> — excessive pinning reduces the ad system&apos;s
            flexibility to test combinations.
          </p>
        </div>
      </Alert>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Headlines (10 required, max 30 characters each)</p>
          <Badge variant={nonEmptyHeadlines.length >= 10 ? "success" : "secondary"}>
            {nonEmptyHeadlines.length}/10 headlines
          </Badge>
        </div>
        <div className="grid gap-2">
          {headlines.map((h, i) => {
            const overLimit = h.text.length > 30
            return (
              <div key={i} className="grid grid-cols-12 items-center gap-2">
                <div className="col-span-7 sm:col-span-8">
                  <Input
                    value={h.text}
                    placeholder={`Headline ${i + 1}`}
                    aria-label={`Headline ${i + 1}`}
                    error={overLimit ? `Exceeds 30 chars (${h.text.length}/30)` : undefined}
                    onChange={(e) => {
                      const next = [...headlines]
                      next[i] = { ...h, text: e.target.value }
                      updateRsa({ headlines: next })
                    }}
                  />
                </div>
                <div className="col-span-2 text-right">
                  <span className={`text-xs font-medium ${overLimit ? "text-red-600" : "text-slate-500"}`}>
                    {h.text.length}/30
                  </span>
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <Select
                    aria-label={`Pin position for Headline ${i + 1}`}
                    value={h.pinned_position ? String(h.pinned_position) : ""}
                    onChange={(e) => {
                      const val = e.target.value ? (Number(e.target.value) as 1 | 2 | 3) : null
                      const next = [...headlines]
                      next[i] = { ...h, pinned_position: val }
                      updateRsa({ headlines: next })
                    }}
                    options={[
                      { label: "Unpinned", value: "" },
                      { label: "Pin Pos 1", value: "1" },
                      { label: "Pin Pos 2", value: "2" },
                      { label: "Pin Pos 3", value: "3" },
                    ]}
                  />
                </div>
              </div>
            )
          })}
        </div>
        {(fieldErrors.headlines || saveErrors.headlines_count || saveErrors.headlines_duplicate) && (
          <p className="text-xs text-red-600">
            {fieldErrors.headlines || saveErrors.headlines_count || saveErrors.headlines_duplicate}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Descriptions (4 required, max 90 characters each)</p>
          <Badge variant={nonEmptyDescriptions.length >= 4 ? "success" : "secondary"}>
            {nonEmptyDescriptions.length}/4 descriptions
          </Badge>
        </div>
        <div className="space-y-2">
          {descriptions.map((d, i) => {
            const overLimit = d.length > 90
            return (
              <div key={i} className="flex items-start gap-2">
                <div className="flex-1">
                  <Input
                    value={d}
                    placeholder={`Description ${i + 1}`}
                    aria-label={`Description ${i + 1}`}
                    error={overLimit ? `Exceeds 90 chars (${d.length}/90)` : undefined}
                    onChange={(e) => {
                      const next = [...descriptions]
                      next[i] = e.target.value
                      updateRsa({ descriptions: next })
                    }}
                  />
                </div>
                <span className={`w-14 pt-2 text-right text-xs font-medium ${overLimit ? "text-red-600" : "text-slate-500"}`}>
                  {d.length}/90
                </span>
              </div>
            )
          })}
        </div>
        {(fieldErrors.descriptions || saveErrors.descriptions_count || saveErrors.descriptions_duplicate) && (
          <p className="text-xs text-red-600">
            {fieldErrors.descriptions || saveErrors.descriptions_count || saveErrors.descriptions_duplicate}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={handleSaveRsa} disabled={saving || hasCharLimitViolation}>
          {saving ? "Saving..." : "Save RSA & Evaluate Quality"}
        </Button>
        {saveMessage && <span className="text-xs font-medium text-emerald-700">{saveMessage}</span>}
        {(saveErrors.char_limit || saveErrors.general) && (
          <span className="text-xs font-medium text-red-600">{saveErrors.char_limit || saveErrors.general}</span>
        )}
      </div>

      {/* Fictional Search Ad Preview */}
      <Card className="border-slate-200 bg-slate-50/70">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Eye className="h-4 w-4 text-blue-600" />
              Fictional Search Ad Preview (Combination #{comboIdx + 1})
            </CardTitle>
            <p className="text-xs text-slate-500">
              Educational representation only — not an exact rendering of Google&apos;s live ad interface.
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => setComboIdx((c) => c + 1)}>
            <RefreshCw className="h-3.5 w-3.5" />
            Next Combination
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border bg-white p-4 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-700">Sponsored</p>
            <p className="text-xs font-medium text-slate-800">{previewData.websiteName}</p>
            <p className="text-xs text-slate-500">{previewData.displayUrl}</p>
            <p className="mt-1 text-base font-semibold text-blue-700">
              {previewData.chosenH.length > 0 ? previewData.chosenH.join(" | ") : "Your Headlines Will Appear Here"}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {previewData.chosenD.length > 0
                ? previewData.chosenD.join(" ")
                : "Your ad descriptions will appear here once entered."}
            </p>
            {finalUrl && (
              <p className="mt-1 text-[11px] text-slate-400">Final URL: {finalUrl}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Ad Quality Checklist & Relevance Recommendations */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Sparkles className="h-4 w-4 text-amber-600" />
            Ad Quality Checklist &amp; Relevance Feedback
          </CardTitle>
          <p className="text-xs text-slate-500">{feedback.disclaimer}</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {checklistRows.map((row) => {
              const passed = feedback.checklist[row.key]
              return (
                <div key={row.key} className="flex items-center gap-2 text-xs">
                  {passed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <span className={passed ? "font-medium text-slate-800" : "text-slate-500"}>{row.label}</span>
                </div>
              )
            })}
          </div>
          {feedback.recommendations.length > 0 && (
            <Alert variant="warning" title="Ad Relevance Recommendations">
              <ul className="list-disc pl-4 text-xs">
                {feedback.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export function AdAssetsPanel({
  state,
  onChange,
}: {
  state: GoogleAdsCampaignState
  onChange: (next: GoogleAdsCampaignState) => void
}) {
  const sitelinks = toSitelinkItems(state.assets.sitelinks, 4)
  const callouts = toCallouts(state.assets.callouts, 4)
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({})

  const validSitelinksCount = sitelinks.filter((s) => s.text.trim() && isValidHttpUrl(s.url)).length
  const validCalloutsCount = callouts.filter((c) => c.trim()).length

  const updateAssets = (nextSitelinks: SitelinkItem[], nextCallouts: string[]) => {
    onChange({
      ...state,
      assets: {
        sitelinks: nextSitelinks,
        callouts: nextCallouts,
      },
    })
  }

  const handleSaveAssets = async () => {
    setSaveMessage(null)
    setSaveErrors({})
    setSaving(true)
    try {
      await apiClient.saveGoogleAdsAssets({
        sitelinks: sitelinks.filter((s) => s.text.trim()),
        callouts: callouts.filter((c) => c.trim()),
        strict_counts: true,
      })
      setSaveMessage("Ad assets saved.")
    } catch (err: unknown) {
      const e = err as { payload?: { validation_errors?: Record<string, string> }; message?: string }
      if (e?.payload?.validation_errors) {
        setSaveErrors(e.payload.validation_errors)
      } else {
        setSaveErrors({ general: e?.message || "Could not save ad assets." })
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Sitelinks */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Sitelink Assets (4 required)</h3>
            <p className="text-xs text-slate-500">Add 4 helpful links with destination URLs and optional descriptions.</p>
          </div>
          <Badge variant={validSitelinksCount >= 4 ? "success" : "secondary"}>
            {validSitelinksCount}/4 sitelinks
          </Badge>
        </div>

        <div className="space-y-3">
          {sitelinks.map((sl, i) => (
            <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-3">
              <div>
                <Input
                  value={sl.text}
                  placeholder={`Sitelink ${i + 1} text (max 25)`}
                  aria-label={`Sitelink ${i + 1} text`}
                  error={sl.text.length > 25 ? `${sl.text.length}/25 chars` : undefined}
                  onChange={(e) => {
                    const next = [...sitelinks]
                    next[i] = { ...sl, text: e.target.value }
                    updateAssets(next, callouts)
                  }}
                />
              </div>
              <div>
                <Input
                  value={sl.url}
                  placeholder="https://example.com/page"
                  aria-label={`Sitelink ${i + 1} URL`}
                  onChange={(e) => {
                    const next = [...sitelinks]
                    next[i] = { ...sl, url: e.target.value }
                    updateAssets(next, callouts)
                  }}
                />
              </div>
              <div className="flex items-center gap-2">
                <Input
                  value={sl.description ?? ""}
                  placeholder="Optional description"
                  aria-label={`Sitelink ${i + 1} description`}
                  onChange={(e) => {
                    const next = [...sitelinks]
                    next[i] = { ...sl, description: e.target.value }
                    updateAssets(next, callouts)
                  }}
                />
                {sitelinks.length > 4 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => updateAssets(sitelinks.filter((_, idx) => idx !== i), callouts)}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
        {saveErrors.sitelinks_count && <p className="text-xs text-red-600">{saveErrors.sitelinks_count}</p>}
      </div>

      {/* Callouts */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Callout Assets (4 required)</h3>
            <p className="text-xs text-slate-500">Short supporting highlights (e.g., Free Shipping, 24/7 Support, max 25 chars).</p>
          </div>
          <Badge variant={validCalloutsCount >= 4 ? "success" : "secondary"}>
            {validCalloutsCount}/4 callouts
          </Badge>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {callouts.map((co, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                value={co}
                placeholder={`Callout ${i + 1} (max 25 chars)`}
                aria-label={`Callout ${i + 1}`}
                error={co.length > 25 ? `${co.length}/25 chars` : undefined}
                onChange={(e) => {
                  const next = [...callouts]
                  next[i] = e.target.value
                  updateAssets(sitelinks, next)
                }}
              />
              <span className={`w-10 text-xs ${co.length > 25 ? "text-red-600" : "text-slate-400"}`}>
                {co.length}/25
              </span>
            </div>
          ))}
        </div>
        {saveErrors.callouts_count && <p className="text-xs text-red-600">{saveErrors.callouts_count}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={handleSaveAssets} disabled={saving}>
          <Pin className="h-4 w-4" />
          {saving ? "Saving..." : "Save Ad Assets"}
        </Button>
        {saveMessage && <span className="text-xs font-medium text-emerald-700">{saveMessage}</span>}
        {Object.entries(saveErrors)
          .filter(([k]) => k !== "sitelinks_count" && k !== "callouts_count")
          .map(([k, msg]) => (
            <span key={k} className="text-xs font-medium text-red-600">
              {msg}
            </span>
          ))}
      </div>
    </div>
  )
}
