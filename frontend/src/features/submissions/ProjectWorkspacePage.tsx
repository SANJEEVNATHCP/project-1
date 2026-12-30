import * as React from "react"
import { Briefcase, FolderKanban, LayoutDashboard, Lock, LogOut, Save, Send, User as UserIcon } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/app/AuthContext"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import { AppLayout } from "@/layouts/AppLayout"
import { PageContainer } from "@/layouts/PageContainer"
import type { NavItem } from "@/layouts/Sidebar"
import { ApiError, apiClient } from "@/services/apiClient"
import type { Module06Checklist, PracticeBrandData, WorkspaceSection } from "@/types/brand"

export function ProjectWorkspacePage() {
  const { logout } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [sections, setSections] = React.useState<WorkspaceSection[]>([])
  const [m06Checklist, setM06Checklist] = React.useState<Module06Checklist | null>(null)
  const [brand, setBrand] = React.useState<PracticeBrandData | null>(null)
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
  const [loading, setLoading] = React.useState(true)
  const [busyKey, setBusyKey] = React.useState<string | null>(null)

  const loadWorkspace = React.useCallback(async () => {
    setLoading(true)
    try {
      const [wsRes, brandRes] = await Promise.all([
        apiClient.getProjectWorkspace(),
        apiClient.getPracticeBrand(),
      ])
      setSections(wsRes.sections)
      setM06Checklist(wsRes.module06_checklist ?? null)
      setBrand(brandRes.practice_brand)
      const nextDrafts: Record<string, string> = {}
      for (const sec of wsRes.sections) {
        const content = sec.latest_submission?.payload_json?.notes
        nextDrafts[sec.key] = typeof content === "string" ? content : ""
      }
      setDrafts(nextDrafts)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadWorkspace()
  }, [loadWorkspace])

  const reuseBrandIntoSection = (secKey: string) => {
    if (!brand) return
    const snippet = [
      `Brand: ${brand.brand_name}`,
      brand.business_description ? `Description: ${brand.business_description}` : "",
      brand.target_audience ? `Audience: ${brand.target_audience}` : "",
      brand.main_business_objective ? `Objective: ${brand.main_business_objective}` : "",
    ]
      .filter(Boolean)
      .join("\n")

    setDrafts((prev) => ({
      ...prev,
      [secKey]: prev[secKey] ? `${prev[secKey]}\n\n${snippet}` : snippet,
    }))
    toast({ title: "Inserted Practice Brand context", variant: "default" })
  }

  const handleSaveDraft = async (sec: WorkspaceSection) => {
    setBusyKey(sec.key)
    try {
      await apiClient.saveSubmissionDraft(sec.module_number, sec.key, {
        notes: drafts[sec.key] ?? "",
        brand_snapshot: brand?.brand_name ?? "",
      })
      await loadWorkspace()
      toast({ title: `Saved draft: ${sec.title}`, variant: "success" })
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof ApiError ? err.message : "Could not save draft.",
        variant: "error",
      })
    } finally {
      setBusyKey(null)
    }
  }

  const handleSubmit = async (sec: WorkspaceSection) => {
    setBusyKey(sec.key)
    try {
      await apiClient.submitDeliverable(sec.module_number, sec.key, {
        notes: drafts[sec.key] ?? "",
        brand_snapshot: brand?.brand_name ?? "",
      })
      await loadWorkspace()
      toast({ title: `Submitted deliverable: ${sec.title}`, variant: "success" })
    } catch (err) {
      toast({
        title: "Submission failed",
        description: err instanceof ApiError ? err.message : "Deliverable cannot be empty.",
        variant: "error",
      })
    } finally {
      setBusyKey(null)
    }
  }

  const navItems: NavItem[] = [
    { label: "Dashboard", to: "/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: "Practice Brand", to: "/brand", icon: <Briefcase className="h-4 w-4" /> },
    { label: "Project Workspace", to: "/workspace", icon: <FolderKanban className="h-4 w-4" /> },
    { label: "My Profile", to: "/profile", icon: <UserIcon className="h-4 w-4" /> },
  ]

  return (
    <AppLayout
      navItems={navItems}
      breadcrumbs={[{ label: "Dashboard", to: "/dashboard" }, { label: "Project Workspace" }]}
      headerActions={
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            await logout()
            navigate("/login", { replace: true })
          }}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      }
    >
      <PageContainer
        title="Practice Brand Project Workspace"
        description={
          brand
            ? `Active Practice Brand: ${brand.brand_name} — 13 cumulative project sections.`
            : "Set up your Practice Brand first to reuse context across sections."
        }
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate("/brand")}>
            Edit Practice Brand
          </Button>
        }
      >
        {!brand && !loading && (
          <Alert variant="warning" title="Practice Brand Not Configured">
            Visit Practice Brand Setup to configure your brand before drafting deliverables.
          </Alert>
        )}

        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <div className="space-y-4">
            {sections.map((sec) => {
              const latest = sec.latest_submission
              const isBusy = busyKey === sec.key

              return (
                <Card key={sec.key} className={sec.is_unlocked ? "" : "bg-slate-50/70 opacity-75"}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="outline">Module {String(sec.module_number).padStart(2, "0")}</Badge>
                      <div className="flex items-center gap-2">
                        {latest?.deadline_at && (
                          <span className="text-xs text-slate-500">
                            Due: {new Date(latest.deadline_at).toLocaleDateString()}
                          </span>
                        )}
                        {latest ? (
                          <Badge
                            variant={
                              latest.status === "submitted" ||
                              latest.status === "resubmitted" ||
                              latest.status === "approved"
                                ? "success"
                                : "warning"
                            }
                          >
                            v{latest.version} • {latest.status.replace(/_/g, " ")}
                          </Badge>
                        ) : !sec.is_unlocked ? (
                          <Badge variant="secondary">
                            <Lock className="mr-1 h-3 w-3" />
                            Locked
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Not started</Badge>
                        )}
                      </div>
                    </div>
                    <CardTitle className="pt-1 text-base">{sec.title}</CardTitle>
                    {latest?.feedback?.[0] && (
                      <CardDescription>{latest.feedback[0].feedback_text}</CardDescription>
                    )}
                  </CardHeader>

                  {sec.is_unlocked && (
                    <CardContent className="space-y-3">
                      {sec.key === "google_ads_campaign" && m06Checklist && (
                        <div className="rounded-lg border bg-slate-50 p-3 text-xs space-y-2">
                          <div className="flex items-center justify-between font-semibold text-slate-800">
                            <span>Module 06 Required Deliverables Checklist</span>
                            <span>
                              {m06Checklist.completed_count}/{m06Checklist.total_count} complete
                            </span>
                          </div>
                          <div className="grid gap-1 sm:grid-cols-2">
                            {m06Checklist.items.map((item) => (
                              <div
                                key={item.key}
                                className={item.completed ? "text-emerald-700" : "text-slate-500"}
                              >
                                {item.completed ? "✓" : "○"} {item.label}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {latest?.feedback?.[0] && (latest.feedback[0].strengths?.length || latest.feedback[0].recommended_changes?.length) ? (
                        <div className="rounded-lg border bg-blue-50/50 p-3 text-xs space-y-1">
                          <p className="font-semibold text-slate-800">Reviewer Feedback</p>
                          {latest.feedback[0].strengths && latest.feedback[0].strengths.length > 0 && (
                            <p><strong>Strengths:</strong> {latest.feedback[0].strengths.join(" · ")}</p>
                          )}
                          {latest.feedback[0].recommended_changes && latest.feedback[0].recommended_changes.length > 0 && (
                            <p><strong>Recommended changes:</strong> {latest.feedback[0].recommended_changes.join(" · ")}</p>
                          )}
                        </div>
                      ) : null}

                      <Textarea
                        placeholder={`Draft your ${sec.title.toLowerCase()} deliverable...`}
                        value={drafts[sec.key] ?? ""}
                        onChange={(e) => setDrafts((d) => ({ ...d, [sec.key]: e.target.value }))}
                      />
                      <div className="flex flex-wrap gap-2">
                        {brand && (
                          <Button type="button" variant="ghost" size="sm" onClick={() => reuseBrandIntoSection(sec.key)}>
                            Reuse Brand Context
                          </Button>
                        )}
                        <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={() => void handleSaveDraft(sec)}>
                          <Save className="h-4 w-4" />
                          Save Draft
                        </Button>
                        <Button type="button" size="sm" disabled={isBusy} onClick={() => void handleSubmit(sec)}>
                          <Send className="h-4 w-4" />
                          {latest && latest.status !== "draft" && latest.status !== "ready_for_submission"
                            ? "Submit Revised Version"
                            : "Submit Deliverable"}
                        </Button>
                      </div>
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </PageContainer>
    </AppLayout>
  )
}
