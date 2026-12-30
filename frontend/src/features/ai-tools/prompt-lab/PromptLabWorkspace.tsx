import * as React from "react"
import { BookmarkPlus, FlaskConical, Play } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/ui/state-views"
import { useToast } from "@/components/ui/toast"
import { ApiError, apiClient } from "@/services/apiClient"
import type {
  FewShotExample,
  OutputFormatType,
  PopulatedTemplateData,
  PromptComparisonData,
  PromptLabProgressData,
  PromptLabPromptData,
  PromptLabTaskData,
  PromptingMethod,
  TemplateCategoryValue,
} from "@/types/promptLab"
import { EvaluationFeedbackPanel } from "./EvaluationFeedbackPanel"
import { FiveComponentBuilder, type FiveComponentValues } from "./FiveComponentBuilder"
import { MethodAndFormatPanel } from "./MethodAndFormatPanel"
import { Module11PortfolioPanel } from "./Module11PortfolioPanel"
import { StudentLibraryPanel } from "./StudentLibraryPanel"
import { TaskSelectorPanel } from "./TaskSelectorPanel"
import { TemplateCataloguePanel } from "./TemplateCataloguePanel"
import { VersionHistoryAndCompare } from "./VersionHistoryAndCompare"

const FORMAT_LABELS: Record<OutputFormatType, string> = {
  plain_text: "Plain text",
  headings: "Headings and sections",
  bullets: "Bullet points",
  table: "Table",
  json: "JSON-style structured output",
}

export function PromptLabWorkspace() {
  const { toast } = useToast()
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [formError, setFormError] = React.useState<string | null>(null)

  const [tasks, setTasks] = React.useState<PromptLabTaskData[]>([])
  const [selectedTaskId, setSelectedTaskId] = React.useState<string>("")
  const [progress, setProgress] = React.useState<PromptLabProgressData | null>(null)
  const [versions, setVersions] = React.useState<PromptLabPromptData[]>([])
  const [activeResult, setActiveResult] = React.useState<PromptLabPromptData | null>(null)
  const [parentPromptId, setParentPromptId] = React.useState<string | null>(null)

  const [components, setComponents] = React.useState<FiveComponentValues>({
    role: "",
    task_instruction: "",
    context: "",
    constraints: "",
  })
  const [promptingMethod, setPromptingMethod] = React.useState<PromptingMethod>("zero_shot")
  const [outputFormat, setOutputFormat] = React.useState<OutputFormatType>("headings")
  const [fewShotExamples, setFewShotExamples] = React.useState<FewShotExample[]>([
    { input: "", output: "" },
    { input: "", output: "" },
  ])

  const [compareV1, setCompareV1] = React.useState("")
  const [compareV2, setCompareV2] = React.useState("")
  const [comparison, setComparison] = React.useState<PromptComparisonData | null>(null)

  const [activeTab, setActiveTab] = React.useState<"lab" | "templates" | "library" | "portfolio">("lab")
  const [libraryRefreshToken, setLibraryRefreshToken] = React.useState(0)
  const [showSaveLibraryForm, setShowSaveLibraryForm] = React.useState(false)
  const [libTitle, setLibTitle] = React.useState("")
  const [libDescription, setLibDescription] = React.useState("")
  const [libCategory, setLibCategory] = React.useState<TemplateCategoryValue>("seo_content")
  const [libTags, setLibTags] = React.useState("")

  const applyTaskStarter = React.useCallback((task: PromptLabTaskData) => {
    setComponents({
      role: task.starter_example.role,
      task_instruction: task.starter_example.task_instruction,
      context: task.starter_example.context,
      constraints: task.starter_example.constraints,
    })
    setOutputFormat(task.starter_example.output_format || "headings")
    setFewShotExamples(
      task.starter_example.few_shot_examples?.length >= 2
        ? task.starter_example.few_shot_examples
        : [
            { input: "", output: "" },
            { input: "", output: "" },
          ]
    )
    setParentPromptId(null)
  }, [])

  const loadLab = React.useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const data = await apiClient.getModule11PromptLabTasks()
      setTasks(data.tasks)
      setProgress(data.progress)
      if (data.tasks.length > 0) {
        const first = data.tasks[0]
        setSelectedTaskId(first.id)
        const vData = await apiClient.getModule11PromptVersions(first.id)
        setVersions(vData.prompts)
        if (vData.prompts.length > 0) {
          const latest = vData.prompts[0]
          setActiveResult(latest)
          setComponents({
            role: latest.role,
            task_instruction: latest.task_instruction,
            context: latest.context,
            constraints: latest.constraints,
          })
          setPromptingMethod(latest.prompting_method)
          setOutputFormat(latest.output_format)
          if (latest.few_shot_examples.length >= 2) {
            setFewShotExamples(latest.few_shot_examples)
          }
          if (vData.prompts.length >= 2) {
            setCompareV1(vData.prompts[vData.prompts.length - 1].id)
            setCompareV2(vData.prompts[0].id)
          }
        } else {
          applyTaskStarter(first)
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Unable to load Prompt Engineering Laboratory.")
    } finally {
      setLoading(false)
    }
  }, [applyTaskStarter])

  React.useEffect(() => {
    void loadLab()
  }, [loadLab])

  const handleSelectTask = async (task: PromptLabTaskData) => {
    setSelectedTaskId(task.id)
    setComparison(null)
    setFormError(null)
    try {
      const vData = await apiClient.getModule11PromptVersions(task.id)
      setVersions(vData.prompts)
      if (vData.prompts.length > 0) {
        const latest = vData.prompts[0]
        setActiveResult(latest)
        setComponents({
          role: latest.role,
          task_instruction: latest.task_instruction,
          context: latest.context,
          constraints: latest.constraints,
        })
        setPromptingMethod(latest.prompting_method)
        setOutputFormat(latest.output_format)
        if (latest.few_shot_examples.length >= 2) setFewShotExamples(latest.few_shot_examples)
        if (vData.prompts.length >= 2) {
          setCompareV1(vData.prompts[vData.prompts.length - 1].id)
          setCompareV2(vData.prompts[0].id)
        }
      } else {
        setActiveResult(null)
        applyTaskStarter(task)
      }
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Unable to load task versions.")
    }
  }

  const combinedPreview = React.useMemo(() => {
    const methodLabel = promptingMethod === "few_shot" ? "Few-Shot Prompting" : "Zero-Shot Prompting"
    const sections = [
      `[METHOD] ${methodLabel}`,
      `[ROLE] ${components.role || "(Enter role)"}`,
      `[TASK] ${components.task_instruction || "(Enter task)"}`,
      `[CONTEXT] ${components.context || "(Enter context)"}`,
      `[CONSTRAINTS] ${components.constraints || "(Enter constraints)"}`,
      `[OUTPUT FORMAT] Present the response as: ${FORMAT_LABELS[outputFormat]}.`,
    ]
    if (promptingMethod === "few_shot") {
      const exText = fewShotExamples
        .map((ex, i) => `Example ${i + 1} Input: ${ex.input}\nExample ${i + 1} Output: ${ex.output}`)
        .join("\n")
      sections.push(`[EXAMPLES]\n${exText}`)
    }
    return sections.join("\n\n")
  }, [components, promptingMethod, outputFormat, fewShotExamples])

  const handleRunDemo = async () => {
    if (!selectedTaskId) return
    setBusy(true)
    setFormError(null)
    try {
      const res = await apiClient.createAndRunModule11Prompt({
        task_id: selectedTaskId,
        parent_prompt_id: parentPromptId,
        ...components,
        prompting_method: promptingMethod,
        output_format: outputFormat,
        few_shot_examples: promptingMethod === "few_shot" ? fewShotExamples : [],
      })
      setActiveResult(res.prompt)
      setProgress(res.progress)
      setParentPromptId(res.prompt.id)
      const vData = await apiClient.getModule11PromptVersions(selectedTaskId)
      setVersions(vData.prompts)
      if (vData.prompts.length >= 2) {
        setCompareV1(vData.prompts[vData.prompts.length - 1].id)
        setCompareV2(vData.prompts[0].id)
      }
      const taskData = await apiClient.getModule11PromptLabTasks()
      setTasks(taskData.tasks)
      toast({ title: `Saved Version ${res.prompt.version_number} & ran demonstration`, variant: "success" })
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Unable to run prompt demonstration.")
    } finally {
      setBusy(false)
    }
  }

  const handleCompare = async () => {
    if (!compareV1 || !compareV2) return
    setBusy(true)
    setFormError(null)
    try {
      const res = await apiClient.compareModule11Prompts(compareV1, compareV2)
      setComparison(res)
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Unable to compare versions.")
    } finally {
      setBusy(false)
    }
  }

  const handleSelectFinal = async (promptId: string) => {
    setBusy(true)
    setFormError(null)
    try {
      const res = await apiClient.selectFinalModule11Prompt(promptId)
      setProgress(res.progress)
      setActiveResult(res.prompt)
      const vData = await apiClient.getModule11PromptVersions(selectedTaskId)
      setVersions(vData.prompts)
      const taskData = await apiClient.getModule11PromptLabTasks()
      setTasks(taskData.tasks)
      toast({ title: `Version ${res.prompt.version_number} selected as Final Prompt`, variant: "success" })
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Unable to select final prompt.")
    } finally {
      setBusy(false)
    }
  }

  const handleSaveCurrentToLibrary = async () => {
    setBusy(true)
    setFormError(null)
    try {
      await apiClient.saveModule11LibraryEntry({
        title: libTitle,
        description: libDescription,
        category: libCategory,
        task_id: selectedTaskId || null,
        source_prompt_id: activeResult?.id || null,
        ...components,
        output_format: outputFormat,
        prompting_method: promptingMethod,
        few_shot_examples: promptingMethod === "few_shot" ? fewShotExamples : [],
        tags: libTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      })
      setShowSaveLibraryForm(false)
      setLibTitle("")
      setLibDescription("")
      setLibTags("")
      setLibraryRefreshToken((n) => n + 1)
      toast({ title: "Saved prompt to My Prompt Library", variant: "success" })
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Unable to save prompt to library.")
    } finally {
      setBusy(false)
    }
  }

  const handleOpenTemplateInLab = (populated: PopulatedTemplateData) => {
    setComponents({
      role: populated.role,
      task_instruction: populated.task_instruction,
      context: populated.context,
      constraints: populated.constraints,
    })
    setOutputFormat(populated.output_format)
    setPromptingMethod(populated.prompting_method)
    setParentPromptId(null)
    setActiveTab("lab")
    toast({ title: `Loaded template "${populated.template_name}" into Prompt Lab`, variant: "success" })
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (errorMsg) {
    return (
      <ErrorState
        title="Prompt Lab Unavailable"
        description={errorMsg}
        actionLabel="Retry"
        onAction={() => void loadLab()}
      />
    )
  }

  const activeTask = tasks.find((t) => t.id === selectedTaskId)

  return (
    <div className="space-y-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-blue-600" />
          <h3 className="text-lg font-bold text-slate-900">
            Module 11: Prompt Engineering & Testing Laboratory
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">Execution Mode: SIMULATED</Badge>
          {progress && (
            <Badge variant={progress.lab_completed ? "success" : "warning"}>
              {progress.total_versions_saved} versions · {progress.final_prompts_selected_count} final selected
            </Badge>
          )}
        </div>
      </div>

      <Alert variant="info" title="Controlled Educational Simulation">
        Construct, test, evaluate, and refine marketing prompts for GreenLeaf Naturals. All outputs are
        deterministic educational demonstrations (`SIMULATED`) — no live AI provider is connected.
      </Alert>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button
          type="button"
          size="sm"
          variant={activeTab === "lab" ? "default" : "outline"}
          onClick={() => setActiveTab("lab")}
        >
          Prompt Engineering Lab
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "templates" ? "default" : "outline"}
          onClick={() => setActiveTab("templates")}
        >
          Template Catalogue (15)
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "library" ? "default" : "outline"}
          onClick={() => setActiveTab("library")}
        >
          My Prompt Library
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "portfolio" ? "default" : "outline"}
          onClick={() => setActiveTab("portfolio")}
        >
          Portfolio Submission (6 Deliverables)
        </Button>
      </div>

      {activeTab === "portfolio" && <Module11PortfolioPanel refreshToken={libraryRefreshToken} />}

      {activeTab === "templates" && (
        <TemplateCataloguePanel
          onOpenInLab={handleOpenTemplateInLab}
          onSavedToLibrary={() => setLibraryRefreshToken((n) => n + 1)}
        />
      )}

      {activeTab === "library" && (
        <StudentLibraryPanel
          refreshToken={libraryRefreshToken}
          onReuseInLab={(payload) => {
            if (payload.task_id) setSelectedTaskId(payload.task_id)
            setComponents({
              role: payload.role,
              task_instruction: payload.task_instruction,
              context: payload.context,
              constraints: payload.constraints,
            })
            setOutputFormat(payload.output_format)
            setPromptingMethod(payload.prompting_method)
            if (payload.few_shot_examples.length >= 2) {
              setFewShotExamples(payload.few_shot_examples)
            }
            setParentPromptId(null)
            setActiveTab("lab")
          }}
        />
      )}

      {activeTab === "lab" && (
        <>
      <TaskSelectorPanel tasks={tasks} selectedTaskId={selectedTaskId} onSelectTask={(t) => void handleSelectTask(t)} />

      <FiveComponentBuilder
        values={components}
        onChange={setComponents}
        onLoadStarter={() => activeTask && applyTaskStarter(activeTask)}
        onLoadWeakExample={() =>
          setComponents({
            role: "Writer",
            task_instruction: "Write about skincare.",
            context: "Skincare product.",
            constraints: "Make it good.",
          })
        }
      />

      <MethodAndFormatPanel
        promptingMethod={promptingMethod}
        onMethodChange={setPromptingMethod}
        fewShotExamples={fewShotExamples}
        onExamplesChange={setFewShotExamples}
        outputFormat={outputFormat}
        onFormatChange={setOutputFormat}
      />

      {/* Combined Prompt Preview & Run Demonstration */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Combined Prompt Preview & Demonstration Runner</CardTitle>
            <Badge variant="secondary">Format: {FORMAT_LABELS[outputFormat]}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-900 p-3 text-xs text-slate-100">
            {combinedPreview}
          </pre>
          {formError && (
            <Alert variant="error" title="Validation Error">
              {formError}
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              Running a demonstration saves a new prompt version without overwriting earlier versions.
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setLibTitle(activeTask ? `${activeTask.title} — Saved` : "My Marketing Prompt")
                  setShowSaveLibraryForm((s) => !s)
                }}
              >
                <BookmarkPlus className="h-4 w-4" />
                Save to My Library
              </Button>
              <Button type="button" onClick={() => void handleRunDemo()} disabled={busy}>
                <Play className="h-4 w-4" />
                {busy ? "Running Demonstration..." : parentPromptId ? "Save New Version & Run Demo" : "Run Demonstration (Save V1)"}
              </Button>
            </div>
          </div>

          {showSaveLibraryForm && (
            <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50/40 p-3">
              <p className="text-xs font-semibold text-slate-800">Save Prompt to Personal Library</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  aria-label="Library prompt title"
                  placeholder="Prompt title"
                  value={libTitle}
                  onChange={(e) => setLibTitle(e.target.value)}
                />
                <Select
                  aria-label="Library prompt category"
                  value={libCategory}
                  onChange={(e) => setLibCategory(e.target.value as TemplateCategoryValue)}
                  options={[
                    { value: "seo_content", label: "SEO and Content" },
                    { value: "social_media", label: "Social Media" },
                    { value: "paid_advertising", label: "Paid Advertising" },
                    { value: "email_customer", label: "Email & Customer" },
                    { value: "marketing_analytics", label: "Marketing Analytics" },
                  ]}
                />
              </div>
              <Input
                aria-label="Library prompt description"
                placeholder="Optional description"
                value={libDescription}
                onChange={(e) => setLibDescription(e.target.value)}
              />
              <Input
                aria-label="Library prompt tags"
                placeholder="Tags (comma-separated, e.g., aloe-gel, search)"
                value={libTags}
                onChange={(e) => setLibTags(e.target.value)}
              />
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={() => void handleSaveCurrentToLibrary()} disabled={busy}>
                  Confirm Save to Library
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setShowSaveLibraryForm(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {activeResult && (
        <>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Demonstration Output — Version {activeResult.version_number}
                </CardTitle>
                <Badge variant="secondary">Mode: {activeResult.execution_mode}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-800">
                {activeResult.demonstration_output}
              </pre>
            </CardContent>
          </Card>

          <EvaluationFeedbackPanel evaluation={activeResult.evaluation} />
        </>
      )}

      <VersionHistoryAndCompare
        versions={versions}
        compareV1={compareV1}
        compareV2={compareV2}
        onSelectV1={setCompareV1}
        onSelectV2={setCompareV2}
        onCompare={() => void handleCompare()}
        comparison={comparison}
        onLoadIntoEditor={(p) => {
          setComponents({
            role: p.role,
            task_instruction: p.task_instruction,
            context: p.context,
            constraints: p.constraints,
          })
          setPromptingMethod(p.prompting_method)
          setOutputFormat(p.output_format)
          if (p.few_shot_examples.length >= 2) setFewShotExamples(p.few_shot_examples)
          setParentPromptId(p.id)
          toast({ title: `Loaded Version ${p.version_number} for refinement` })
        }}
        onSelectFinal={(id) => void handleSelectFinal(id)}
        busy={busy}
      />
        </>
      )}
    </div>
  )
}
