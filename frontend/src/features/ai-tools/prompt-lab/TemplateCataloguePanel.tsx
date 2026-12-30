import * as React from "react"
import { ArrowRight, BookOpen, BookmarkPlus, Search } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, ErrorState } from "@/components/ui/state-views"
import { useToast } from "@/components/ui/toast"
import { ApiError, apiClient } from "@/services/apiClient"
import type { PopulatedTemplateData, PromptTemplateData } from "@/types/promptLab"

export function TemplateCataloguePanel({
  onOpenInLab,
  onSavedToLibrary,
}: {
  onOpenInLab: (populated: PopulatedTemplateData) => void
  onSavedToLibrary: () => void
}) {
  const { toast } = useToast()
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [formError, setFormError] = React.useState<string | null>(null)

  const [categories, setCategories] = React.useState<Array<{ value: string; label: string }>>([])
  const [templates, setTemplates] = React.useState<PromptTemplateData[]>([])
  const [selectedCategory, setSelectedCategory] = React.useState<string>("")
  const [searchQuery, setSearchQuery] = React.useState<string>("")

  const [selectedTemplate, setSelectedTemplate] = React.useState<PromptTemplateData | null>(null)
  const [varValues, setVarValues] = React.useState<Record<string, string>>({})
  const [populated, setPopulated] = React.useState<PopulatedTemplateData | null>(null)

  const loadTemplates = React.useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const data = await apiClient.getModule11Templates({
        category: selectedCategory || undefined,
        q: searchQuery.trim() || undefined,
      })
      setCategories(data.categories)
      setTemplates(data.templates)
      if (data.templates.length > 0 && !selectedTemplate) {
        const first = data.templates[0]
        setSelectedTemplate(first)
        const initVars: Record<string, string> = {}
        first.variables.forEach((v) => {
          initVars[v.key] = v.default_example
        })
        setVarValues(initVars)
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Unable to load prompt templates.")
    } finally {
      setLoading(false)
    }
  }, [selectedCategory, searchQuery, selectedTemplate])

  React.useEffect(() => {
    void loadTemplates()
  }, [loadTemplates])

  const handleSelectTemplate = (tpl: PromptTemplateData) => {
    setSelectedTemplate(tpl)
    setPopulated(null)
    setFormError(null)
    const initVars: Record<string, string> = {}
    tpl.variables.forEach((v) => {
      initVars[v.key] = v.default_example
    })
    setVarValues(initVars)
  }

  const handleGeneratePreview = async () => {
    if (!selectedTemplate) return
    setBusy(true)
    setFormError(null)
    try {
      const res = await apiClient.populateModule11Template(selectedTemplate.id, varValues)
      setPopulated(res)
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Please fill in all required template variables.")
    } finally {
      setBusy(false)
    }
  }

  const handleSaveTemplateToLibrary = async () => {
    if (!selectedTemplate || !populated) return
    setBusy(true)
    setFormError(null)
    try {
      await apiClient.saveModule11LibraryEntry({
        title: `${selectedTemplate.name} — Custom`,
        description: selectedTemplate.description,
        category: selectedTemplate.category,
        source_template_id: selectedTemplate.id,
        role: populated.role,
        task_instruction: populated.task_instruction,
        context: populated.context,
        constraints: populated.constraints,
        output_format: populated.output_format,
        prompting_method: populated.prompting_method,
        tags: [selectedTemplate.category_label],
      })
      toast({ title: "Template saved to My Prompt Library", variant: "success" })
      onSavedToLibrary()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Unable to save template to library.")
    } finally {
      setBusy(false)
    }
  }

  if (loading && templates.length === 0) {
    return <Skeleton className="h-48 w-full" />
  }

  if (errorMsg) {
    return (
      <ErrorState
        title="Template Catalogue Unavailable"
        description={errorMsg}
        actionLabel="Retry"
        onAction={() => void loadTemplates()}
      />
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4 text-blue-600" />
              Reusable Prompt Template Catalogue ({templates.length})
            </CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
              <Input
                aria-label="Search templates"
                placeholder="Search templates..."
                className="pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={selectedCategory === "" ? "default" : "outline"}
              onClick={() => setSelectedCategory("")}
            >
              All Categories
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat.value}
                type="button"
                size="sm"
                variant={selectedCategory === cat.value ? "default" : "outline"}
                onClick={() => setSelectedCategory(cat.value)}
              >
                {cat.label}
              </Button>
            ))}
          </div>

          {templates.length === 0 ? (
            <EmptyState
              title="No matching templates"
              description="Try clearing your search or selecting All Categories."
            />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((tpl) => {
                const active = selectedTemplate?.id === tpl.id
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-blue-600 bg-blue-50 text-blue-950"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <Badge variant="secondary">{tpl.category_label}</Badge>
                      <span className="text-[11px] text-slate-500">#{tpl.order_index}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold">{tpl.name}</p>
                    <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{tpl.description}</p>
                  </button>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedTemplate && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">{selectedTemplate.name}</CardTitle>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">{selectedTemplate.output_format_label}</Badge>
                <Badge variant="secondary">
                  {selectedTemplate.recommended_method === "few_shot" ? "Few-Shot" : "Zero-Shot"}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 md:grid-cols-2">
              <div className="space-y-1">
                <p><strong>Objective:</strong> {selectedTemplate.marketing_objective}</p>
                <p><strong>When to use:</strong> {selectedTemplate.when_to_use}</p>
              </div>
              <div className="space-y-1">
                <p><strong>Common mistakes to avoid:</strong> {selectedTemplate.common_mistakes}</p>
                <p><strong>Example prompt:</strong> {selectedTemplate.example_completed_prompt}</p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-800">Fill Template Variables</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {selectedTemplate.variables.map((v) => (
                  <div key={v.key} className="space-y-1">
                    <label htmlFor={`tpl-var-${v.key}`} className="block text-xs font-medium text-slate-700">
                      {v.label} {v.required && <span className="text-red-600">*</span>}
                    </label>
                    <Input
                      id={`tpl-var-${v.key}`}
                      placeholder={v.placeholder}
                      value={varValues[v.key] ?? ""}
                      onChange={(e) => setVarValues((prev) => ({ ...prev, [v.key]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
            </div>

            {formError && (
              <Alert variant="error" title="Variable Validation Error">
                {formError}
              </Alert>
            )}

            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void handleGeneratePreview()} disabled={busy}>
                Generate Prompt Preview
              </Button>
              {populated && (
                <>
                  <Button type="button" variant="secondary" onClick={() => onOpenInLab(populated)}>
                    <ArrowRight className="h-4 w-4" />
                    Open in Prompt Lab
                  </Button>
                  <Button type="button" variant="outline" onClick={() => void handleSaveTemplateToLibrary()} disabled={busy}>
                    <BookmarkPlus className="h-4 w-4" />
                    Save to My Library
                  </Button>
                </>
              )}
            </div>

            {populated && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Completed Five-Component Prompt Preview</p>
                <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-900 p-3 text-xs text-slate-100">
                  {populated.combined_prompt}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
