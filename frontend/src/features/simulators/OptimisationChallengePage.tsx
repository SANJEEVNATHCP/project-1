import { useEffect, useState } from "react"
import {
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  FolderKanban,
  Globe,
  LayoutDashboard,
  LogOut,
  PlayCircle,
  RefreshCw,
  Target,
} from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/app/AuthContext"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ProgressBar } from "@/components/ui/progress"
import { Select } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { AppLayout } from "@/layouts/AppLayout"
import { PageContainer } from "@/layouts/PageContainer"
import type { NavItem } from "@/layouts/Sidebar"
import { apiClient } from "@/services/apiClient"
import type { OptimisationChallengeData, OptimisationDecision } from "@/types/simulator"

export function OptimisationChallengePage() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [challenge, setChallenge] = useState<OptimisationChallengeData | null>(null)
  const [decisions, setDecisions] = useState<Record<string, OptimisationDecision>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resimulating, setResimulating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await apiClient.getOptimisationChallenge()
        setChallenge(res)
        const initial: Record<string, OptimisationDecision> = {}
        for (const p of res.problems) {
          const existing = res.decisions.find((d) => d.problem_code === p.code)
          initial[p.code] = existing ?? {
            problem_code: p.code,
            selected_action: p.available_actions[0]?.id ?? "",
            reason: "",
          }
        }
        setDecisions(initial)
      } catch (err: unknown) {
        const e = err as { message?: string }
        setError(e?.message || "Run a Google Ads simulation first to unlock the optimisation challenge.")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleSaveDecisions = async () => {
    if (!challenge) return
    setError(null)
    setStatusMsg(null)
    setSaving(true)
    try {
      const payload = Object.values(decisions)
      const updated = await apiClient.saveOptimisationDecisions(challenge.id, payload)
      setChallenge(updated)
      setStatusMsg("Optimisation decisions saved. You can now update your campaign or run re-simulation.")
    } catch (err: unknown) {
      const e = err as { payload?: { validation_errors?: Record<string, string> }; message?: string }
      if (e?.payload?.validation_errors) {
        setError(Object.values(e.payload.validation_errors).join(" "))
      } else {
        setError(e?.message || "Could not save decisions.")
      }
    } finally {
      setSaving(false)
    }
  }

  const handleResimulate = async () => {
    if (!challenge) return
    setError(null)
    setStatusMsg(null)
    setResimulating(true)
    try {
      const updated = await apiClient.resimulateOptimisation(challenge.id)
      setChallenge(updated)
      setStatusMsg(`Re-simulation Run #${updated.resimulated_run_number} complete with before-and-after comparison.`)
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e?.message || "Could not run re-simulation.")
    } finally {
      setResimulating(false)
    }
  }

  const navItems: NavItem[] = [
    { label: "Dashboard", to: "/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: "Practice Brand", to: "/brand", icon: <Briefcase className="h-4 w-4" /> },
    { label: "Project Workspace", to: "/workspace", icon: <FolderKanban className="h-4 w-4" /> },
    { label: "Google Ads Simulator", to: "/simulators/google-ads", icon: <PlayCircle className="h-4 w-4" /> },
    { label: "Landing Page Audit", to: "/simulators/landing-page", icon: <Globe className="h-4 w-4" /> },
    { label: "Optimisation Challenge", to: "/simulators/optimisation", icon: <Target className="h-4 w-4" /> },
  ]

  return (
    <AppLayout
      navItems={navItems}
      breadcrumbs={[{ label: "Dashboard", to: "/dashboard" }, { label: "Optimisation Challenge" }]}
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
        title="Google Ads Campaign Optimisation Challenge"
        description="Analyse simulated performance, choose evidence-backed improvements within budget, and evaluate trade-offs."
      >
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : !challenge ? (
          <Alert variant="warning" title="No Baseline Simulation Found">
            {error || "Complete a Google Ads Search simulation first."}
          </Alert>
        ) : (
          <div className="space-y-6">
            {/* 1. Challenge Introduction */}
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      Challenge Brief (Baseline Run #{challenge.baseline_run_number})
                    </CardTitle>
                    <CardDescription>{challenge.challenge_intro.task_explanation}</CardDescription>
                  </div>
                  <Badge variant={challenge.status === "completed" ? "success" : "secondary"}>
                    {challenge.status.replace("_", " ").toUpperCase()}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg border p-3">
                  <p className="text-slate-500">Objective</p>
                  <p className="font-semibold uppercase">{challenge.challenge_intro.business_objective}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-slate-500">Planned Budget</p>
                  <p className="font-semibold">
                    ₹{challenge.challenge_intro.budget_constraints.total_planned_budget} (
                    {challenge.challenge_intro.budget_constraints.campaign_duration_days} days)
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-slate-500">Target / Break-Even CPA</p>
                  <p className="font-semibold">
                    ₹{challenge.challenge_intro.targets.target_cpa} / ₹
                    {challenge.challenge_intro.targets.break_even_cpa}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-slate-500">Target ROAS</p>
                  <p className="font-semibold">{challenge.challenge_intro.targets.target_roas}x</p>
                </div>
              </CardContent>
            </Card>

            {/* 2. Optimisation Workspace */}
            <div className="space-y-4">
              {challenge.problems.map((problem) => {
                const dec = decisions[problem.code] ?? {
                  problem_code: problem.code,
                  selected_action: problem.available_actions[0]?.id ?? "",
                  reason: "",
                }
                const selectedActionMeta = problem.available_actions.find((a) => a.id === dec.selected_action)

                return (
                  <Card key={problem.code}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">{problem.title}</CardTitle>
                      <CardDescription>{problem.problem_description}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="rounded border bg-slate-50 p-2.5">
                        <p>
                          <strong>Evidence:</strong> {problem.evidence}
                        </p>
                        <p className="mt-1">
                          <strong>Possible causes:</strong> {problem.possible_causes.join(" · ")}
                        </p>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-medium">Select Improvement Action</label>
                          <Select
                            aria-label={`Action for ${problem.code}`}
                            value={dec.selected_action}
                            onChange={(e) =>
                              setDecisions({
                                ...decisions,
                                [problem.code]: { ...dec, selected_action: e.target.value },
                              })
                            }
                            options={problem.available_actions.map((a) => ({ label: a.label, value: a.id }))}
                          />
                          {selectedActionMeta && (
                            <p className="mt-1 text-slate-500">
                              <strong>Purpose:</strong> {selectedActionMeta.educational_purpose}
                            </p>
                          )}
                        </div>
                        <div>
                          <label className="mb-1 block font-medium">Reason for Selecting Action *</label>
                          <Textarea
                            aria-label={`Reason for ${problem.code}`}
                            value={dec.reason}
                            placeholder="Explain using campaign evidence why this action helps..."
                            onChange={(e) =>
                              setDecisions({
                                ...decisions,
                                [problem.code]: { ...dec, reason: e.target.value },
                              })
                            }
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>

            {error && <Alert variant="error">{error}</Alert>}
            {statusMsg && <Alert variant="success">{statusMsg}</Alert>}

            <div className="flex flex-wrap gap-3">
              <Button type="button" onClick={handleSaveDecisions} disabled={saving}>
                {saving ? "Saving Decisions..." : "Save Optimisation Decisions"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleResimulate}
                disabled={resimulating || challenge.status === "open"}
              >
                <RefreshCw className="h-4 w-4" />
                {resimulating ? "Re-simulating..." : "Run Re-Simulation & Compare"}
              </Button>
            </div>

            {/* 3. Before-and-After Comparison & Decision Evaluation */}
            {challenge.status === "completed" && challenge.comparison.rows && (
              <div className="space-y-6 border-t pt-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Before &amp; After Comparison (Run #{challenge.baseline_run_number} vs Run #
                      {challenge.resimulated_run_number})
                    </CardTitle>
                    <CardDescription>{challenge.comparison.tradeoff_note}</CardDescription>
                  </CardHeader>
                  <CardContent className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b text-slate-500">
                          <th className="py-2 pr-3">Metric</th>
                          <th className="py-2 pr-3">Before</th>
                          <th className="py-2 pr-3">After</th>
                          <th className="py-2 pr-3">Change</th>
                          <th className="py-2">Outcome</th>
                        </tr>
                      </thead>
                      <tbody>
                        {challenge.comparison.rows.map((r) => (
                          <tr key={r.metric} className="border-b last:border-0">
                            <td className="py-2 pr-3 font-medium">{r.label}</td>
                            <td className="py-2 pr-3">{r.before}</td>
                            <td className="py-2 pr-3">{r.after}</td>
                            <td className="py-2 pr-3">{r.delta > 0 ? `+${r.delta}` : r.delta}</td>
                            <td className="py-2">
                              <Badge
                                variant={
                                  r.direction === "improved"
                                    ? "success"
                                    : r.direction === "declined"
                                      ? "warning"
                                      : "secondary"
                                }
                              >
                                {r.direction === "improved" ? (
                                  <ArrowUpRight className="mr-1 inline h-3 w-3" />
                                ) : r.direction === "declined" ? (
                                  <ArrowDownRight className="mr-1 inline h-3 w-3" />
                                ) : null}
                                {r.direction}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Decision Evaluation Score: {challenge.evaluation_score} / 100
                    </CardTitle>
                    <CardDescription>{challenge.evaluation.grading_note}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ProgressBar value={challenge.evaluation_score} max={100} />
                    <div className="grid gap-2 sm:grid-cols-3 text-xs">
                      {challenge.evaluation.criteria?.map((c) => (
                        <div key={c.criterion} className="rounded border p-2.5">
                          <p className="font-semibold">{c.label}</p>
                          <p className="text-slate-600">
                            {c.score} / {c.weight}
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        )}
      </PageContainer>
    </AppLayout>
  )
}
