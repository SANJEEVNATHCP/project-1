import * as React from "react"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  LayoutDashboard,
  Lock,
  LogOut,
  PlayCircle,
  Save,
  User as UserIcon,
} from "lucide-react"
import { Navigate, useNavigate, useParams } from "react-router-dom"
import { useAuth } from "@/app/AuthContext"
import { useProgression } from "@/app/ProgressionContext"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ProgressBar } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, ErrorState } from "@/components/ui/state-views"
import { useToast } from "@/components/ui/toast"
import { AppLayout } from "@/layouts/AppLayout"
import { PageContainer } from "@/layouts/PageContainer"
import type { NavItem } from "@/layouts/Sidebar"
import { ApiError, apiClient } from "@/services/apiClient"
import type { LearningPlayerPayload } from "@/types/learning"
import { ActivityEngine } from "@/features/activities/ActivityEngine"
import { AIToolsWorkspace } from "@/features/ai-tools/AIToolsWorkspace"
import { AIOutputComparisonWorkspace } from "@/features/ai-tools/comparisons/AIOutputComparisonWorkspace"
import { ResponsibleAIChallenge } from "@/features/ai-tools/responsible-ai/ResponsibleAIChallenge"
import { PromptLabWorkspace } from "@/features/ai-tools/prompt-lab/PromptLabWorkspace"
import { AssessmentPlayer } from "@/features/assessments/AssessmentPlayer"
import { ContentRenderer } from "./components/ContentRenderer"
import { InteractiveActivities } from "./components/InteractiveActivities"

export function ModuleWorkspacePage() {
  const { moduleNumber } = useParams<{ moduleNumber: string }>()
  const modNum = Number(moduleNumber)
  const { logout } = useAuth()
  const { overview, refreshOverview } = useProgression()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [playerData, setPlayerData] = React.useState<LearningPlayerPayload | null>(null)
  const [selectedStepKey, setSelectedStepKey] = React.useState<string>("business_scenario")
  const [localActivityState, setLocalActivityState] = React.useState<Record<string, unknown>>({})
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [blockedGate, setBlockedGate] = React.useState<{
    message: string
    pending_workspaces: string[]
  } | null>(null)

  const loadPlayer = React.useCallback(async () => {
    if (!Number.isFinite(modNum) || modNum < 1 || modNum > 18) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const data = await apiClient.getLearningPlayer(modNum)
      setPlayerData(data)
      const activeStepKey = data.module.current_step
      setSelectedStepKey(activeStepKey)
      const activeStep = data.module.steps.find((s) => s.step_type === activeStepKey)
      setLocalActivityState(activeStep?.activity_state ?? {})
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Unable to load learning player.")
    } finally {
      setLoading(false)
    }
  }, [modNum])

  React.useEffect(() => {
    void loadPlayer()
  }, [loadPlayer])

  // Linear Progression Guard: prevent skipping to locked modules
  if (overview && modNum > overview.current_module_number) {
    return <Navigate to={`/modules/${overview.current_module_number}`} replace />
  }

  const detail = playerData?.module
  const steps = detail?.steps ?? []
  const currentStepIdx = steps.findIndex((s) => s.step_type === selectedStepKey)
  const activeStep = steps[currentStepIdx]

  const selectStep = (stepType: string) => {
    const target = steps.find((s) => s.step_type === stepType)
    if (!target) return
    // Only allow viewing completed or current in-progress steps
    if (target.status === "not_started" && detail?.current_step !== stepType) return
    setSelectedStepKey(stepType)
    setLocalActivityState(target.activity_state ?? {})
  }

  const handleSaveProgress = async () => {
    if (!activeStep || detail?.is_read_only) return
    setBusy(true)
    setErrorMsg(null)
    try {
      await apiClient.saveLearningStepProgress(modNum, activeStep.step_type, localActivityState)
      toast({ title: "Progress saved", variant: "success" })
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to save progress.")
    } finally {
      setBusy(false)
    }
  }

  const handleNext = async () => {
    if (!activeStep || !detail) return
    if (activeStep.status === "completed") {
      const nextStep = steps[currentStepIdx + 1]
      if (nextStep) selectStep(nextStep.step_type)
      return
    }
    if (["assessment_feedback", "mastery_check", "module_completion"].includes(activeStep.step_type)) {
      return
    }
    setBusy(true)
    setErrorMsg(null)
    setBlockedGate(null)
    try {
      const updatedModule = await apiClient.completeLearningStep(
        modNum,
        activeStep.step_type,
        localActivityState
      )
      setPlayerData((prev) => (prev ? { ...prev, module: updatedModule } : prev))
      setSelectedStepKey(updatedModule.current_step)
      const nextStepObj = updatedModule.steps.find((s) => s.step_type === updatedModule.current_step)
      setLocalActivityState(nextStepObj?.activity_state ?? {})
      await refreshOverview()
      toast({ title: "Step completed", variant: "success" })
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const payload = (err.data ?? {}) as { message?: string; pending_workspaces?: string[] }
        const msg = payload.message || err.message || "Complete the required workspace before advancing."
        setBlockedGate({
          message: msg,
          pending_workspaces: payload.pending_workspaces ?? [],
        })
        setErrorMsg(msg)
      } else {
        setErrorMsg(err instanceof ApiError ? err.message : "Cannot advance step.")
      }
    } finally {
      setBusy(false)
    }
  }

  const handlePrevious = () => {
    if (currentStepIdx > 0) {
      selectStep(steps[currentStepIdx - 1].step_type)
    }
  }

  const handleCompleteModule = async () => {
    setBusy(true)
    setErrorMsg(null)
    try {
      const nextOverview = await apiClient.completeModule(modNum)
      await refreshOverview()
      toast({
        title: `Module ${String(modNum).padStart(2, "0")} Completed!`,
        description: `Module ${String(nextOverview.current_module_number).padStart(2, "0")} is now unlocked.`,
        variant: "success",
      })
      navigate("/dashboard")
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Cannot complete module yet.")
    } finally {
      setBusy(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate("/login", { replace: true })
  }

  const navItems: NavItem[] = [
    { label: "Dashboard", to: "/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      label: `Module ${String(overview?.current_module_number ?? modNum).padStart(2, "0")}`,
      to: `/modules/${overview?.current_module_number ?? modNum}`,
      icon: <PlayCircle className="h-4 w-4" />,
      badge: "Active",
    },
    { label: "My Profile", to: "/profile", icon: <UserIcon className="h-4 w-4" /> },
  ]

  const completedCount = detail?.completed_steps?.length ?? 0
  const matchingUnit =
    playerData?.learning_units.find((u) => u.order_index === currentStepIdx + 1) ??
    playerData?.learning_units[0]

  return (
    <AppLayout
      navItems={navItems}
      breadcrumbs={[
        { label: playerData?.course_title ?? "Course", to: "/dashboard" },
        ...(detail ? [{ label: `Phase ${detail.phase_number}: ${detail.phase_title}` }] : []),
        { label: `Module ${String(modNum).padStart(2, "0")}` },
      ]}
      headerActions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate("/dashboard")}>
            Exit Learning
          </Button>
          <Button variant="outline" size="sm" onClick={() => void handleLogout()}>
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </Button>
        </div>
      }
    >
      <PageContainer
        title={detail ? `Module ${String(detail.module_number).padStart(2, "0")}: ${detail.title}` : `Module ${modNum}`}
        description={detail ? `Phase ${detail.phase_number}: ${detail.phase_title}` : "Loading module..."}
        actions={
          detail && (
            <div className="flex items-center gap-2">
              {detail.is_read_only ? (
                <Badge variant="success">Completed (Revision Mode)</Badge>
              ) : (
                <Button variant="outline" size="sm" onClick={() => void handleSaveProgress()} disabled={busy}>
                  <Save className="h-4 w-4" />
                  Save Progress
                </Button>
              )}
            </div>
          )
        }
      >
        {loading ? (
          <Skeleton className="h-72 w-full" />
        ) : errorMsg && !detail ? (
          <ErrorState title="Unable to load module" description={errorMsg} onAction={() => void loadPlayer()} />
        ) : detail ? (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Topic / Step Navigation Panel */}
            <aside aria-label="Module steps navigation" className="space-y-4 lg:col-span-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Module Progress</CardTitle>
                  <ProgressBar value={(completedCount / 10) * 100} label={`${completedCount} / 10 steps`} showValue />
                </CardHeader>
                <CardContent className="space-y-1.5">
                  {steps.map((step) => {
                    const isSelected = step.step_type === selectedStepKey
                    const isAccessible =
                      step.status === "completed" ||
                      step.status === "in_progress" ||
                      detail.current_step === step.step_type

                    return (
                      <button
                        key={step.step_type}
                        type="button"
                        disabled={!isAccessible}
                        aria-current={isSelected ? "step" : undefined}
                        onClick={() => selectStep(step.step_type)}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          isSelected
                            ? "bg-blue-50 font-semibold text-blue-900"
                            : isAccessible
                              ? "text-slate-700 hover:bg-slate-100 cursor-pointer"
                              : "text-slate-400 cursor-not-allowed"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          {step.status === "completed" ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : isAccessible ? (
                            <Circle className="h-4 w-4 shrink-0 text-blue-600" />
                          ) : (
                            <Lock className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className="truncate">
                            {step.order_index}. {step.label}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </CardContent>
              </Card>
            </aside>

            {/* Main Learning Content Area */}
            <div className="space-y-6 lg:col-span-8">
              {errorMsg && <Alert variant="error" title="Action Blocked">{errorMsg}</Alert>}

              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary">
                      Step {activeStep?.order_index ?? 1} of {steps.length}
                    </Badge>
                    <Badge variant={activeStep?.status === "completed" ? "success" : "warning"}>
                      {activeStep?.display_label}
                    </Badge>
                  </div>
                  <CardTitle className="pt-1 text-xl">{activeStep?.label}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {playerData?.has_content && matchingUnit ? (
                    <>
                      <ContentRenderer
                        blocks={matchingUnit.content_blocks}
                        guidedPrompts={matchingUnit.interactive_config?.guided_prompts}
                      />
                      <InteractiveActivities
                        activities={matchingUnit.interactive_config?.activities ?? []}
                        savedState={localActivityState}
                        readOnly={detail.is_read_only}
                        onStateChange={(id, val) =>
                          setLocalActivityState((prev) => ({ ...prev, [id]: val }))
                        }
                      />
                    </>
                  ) : (
                    <EmptyState
                      title="Curriculum content not seeded yet"
                      description="This module is unlocked, and its structured learning units will appear here once published from the backend."
                    />
                  )}

                  {/* Module 06 Integrated Google Ads Journey Panel */}
                  {modNum === 6 &&
                    activeStep &&
                    [
                      "interactive_tool_tour",
                      "guided_practice",
                      "independent_challenge",
                      "deliverable_submission",
                      "simulated_results",
                    ].includes(activeStep.step_type) && (
                      <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              Module 06: Google Ads Search Campaign Workflow
                            </p>
                            <p className="text-xs text-slate-600">
                              Build your campaign, audit your landing page, run simulations, optimise, and submit your deliverable.
                            </p>
                          </div>
                          <Badge variant="secondary">Integrated Workspace</Badge>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button type="button" size="sm" onClick={() => navigate("/simulators/google-ads")}>
                            <PlayCircle className="h-4 w-4" />
                            1. Campaign Simulator
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => navigate("/simulators/landing-page")}>
                            2. Landing-Page Audit
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => navigate("/simulators/optimisation")}>
                            3. Optimisation Challenge
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => navigate("/workspace")}>
                            4. Submit Deliverable
                          </Button>
                        </div>
                      </div>
                    )}

                  {/* Prompt 25: simulation registry entry for this module.
                      Only tested/published simulations are playable; planned ones show as such. */}
                  {detail.simulations && detail.simulations.length > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                      <p className="text-sm font-semibold text-slate-900">Module Simulation</p>
                      <div className="flex flex-wrap gap-2">
                        {detail.simulations.map((s) => (
                          <Button key={s.slug} type="button" size="sm"
                            variant={s.is_playable ? "default" : "outline"}
                            disabled={!s.is_playable || !s.entry_point}
                            onClick={() => s.entry_point && navigate(s.entry_point)}>
                            {s.name}
                            {!s.is_playable && ` (${(s.implementation_status ?? "planned").replace(/_/g, " ")})`}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Module 10 AI Tools Exploration Workspace */}
                  {modNum === 10 &&
                    activeStep &&
                    ["interactive_tool_tour", "guided_practice"].includes(
                      activeStep.step_type
                    ) && (
                      <div id="module10-workspace-anchor">
                        <AIToolsWorkspace />
                      </div>
                    )}

                  {/* Module 10 AI Output Comparison & Evaluation Workspace */}
                  {modNum === 10 &&
                    activeStep &&
                    ["independent_challenge"].includes(
                      activeStep.step_type
                    ) && (
                      <div id="module10-workspace-anchor">
                        <AIOutputComparisonWorkspace />
                      </div>
                    )}

                  {/* Module 10 Fact-Checking & Responsible AI Challenge */}
                  {modNum === 10 &&
                    activeStep &&
                    ["deliverable_submission", "simulated_results"].includes(
                      activeStep.step_type
                    ) && (
                      <div id="module10-workspace-anchor">
                        <ResponsibleAIChallenge />
                      </div>
                    )}

                  {/* Module 11 Prompt Engineering & Testing Laboratory */}
                  {modNum === 11 &&
                    activeStep &&
                    [
                      "guided_practice",
                      "independent_challenge",
                      "deliverable_submission",
                      "simulated_results",
                    ].includes(activeStep.step_type) && (
                      <div id="module11-workspace-anchor">
                        <PromptLabWorkspace />
                      </div>
                    )}

                  {/* Practical Activity Engine on Guided Practice & Independent Challenge */}
                  {activeStep &&
                    ["guided_practice", "independent_challenge"].includes(activeStep.step_type) && (
                      <ActivityEngine moduleNumber={modNum} readOnly={detail.is_read_only} />
                    )}

                  {/* Assessment & Mastery Controls on Final Steps */}
                  {activeStep &&
                    ["assessment_feedback", "mastery_check", "module_completion"].includes(activeStep.step_type) && (
                      <AssessmentPlayer
                        moduleNumber={modNum}
                        onPassed={() => {
                          void loadPlayer()
                          void refreshOverview()
                        }}
                        onCompleteModule={() => void handleCompleteModule()}
                      />
                    )}

                  {blockedGate && (
                    <Alert variant="warning" title="Required Workspace Incomplete">
                      <div className="space-y-2 text-xs">
                        <p>{blockedGate.message}</p>
                        {blockedGate.pending_workspaces.length > 0 && (
                          <p className="font-medium">
                            Pending:{" "}
                            {blockedGate.pending_workspaces
                              .map((w) => w.replace(/_/g, " "))
                              .join(", ")}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const anchor =
                                document.getElementById("module10-workspace-anchor") ??
                                document.getElementById("module11-workspace-anchor")
                              anchor?.scrollIntoView({ behavior: "smooth" })
                            }}
                          >
                            Go to Required Workspace
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setBlockedGate(null)
                              setErrorMsg(null)
                              void loadPlayer()
                            }}
                          >
                            Refresh Completion Status
                          </Button>
                        </div>
                      </div>
                    </Alert>
                  )}

                  {/* Previous / Next Controls */}
                  <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                    <Button
                      variant="outline"
                      onClick={handlePrevious}
                      disabled={currentStepIdx <= 0 || busy}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      onClick={() => void handleNext()}
                      disabled={
                        busy ||
                        currentStepIdx >= steps.length - 1 ||
                        (!detail.is_read_only &&
                          activeStep?.status !== "completed" &&
                          ["assessment_feedback", "mastery_check", "module_completion"].includes(
                            activeStep?.step_type ?? ""
                          ))
                      }
                    >
                      {activeStep?.status === "completed" ? "Next" : "Complete & Next"}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : null}
      </PageContainer>
    </AppLayout>
  )
}
