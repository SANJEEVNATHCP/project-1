import { useEffect, useState } from "react"
import { Save } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { apiClient } from "@/services/apiClient"
import type { AIToolsWorkspaceProgress, StudentAIToolReflectionData } from "@/types/aiTools"

export function StudentReflectionForm({
  categoryId,
  categoryName,
  existingReflection,
  onSaved,
}: {
  categoryId: string
  categoryName: string
  existingReflection: StudentAIToolReflectionData | null
  onSaved: (reflection: StudentAIToolReflectionData, progress: AIToolsWorkspaceProgress) => void
}) {
  const [form, setForm] = useState<StudentAIToolReflectionData>({
    what_category_does: existingReflection?.what_category_does || "",
    marketing_task: existingReflection?.marketing_task || "",
    important_limitation: existingReflection?.important_limitation || "",
    human_review_situation: existingReflection?.human_review_situation || "",
  })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  useEffect(() => {
    setForm({
      what_category_does: existingReflection?.what_category_does || "",
      marketing_task: existingReflection?.marketing_task || "",
      important_limitation: existingReflection?.important_limitation || "",
      human_review_situation: existingReflection?.human_review_situation || "",
    })
    setErrors({})
    setSavedNotice(null)
  }, [categoryId, existingReflection])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})
    setSavedNotice(null)
    setSaving(true)
    try {
      const res = await apiClient.saveModule10AIReflection({
        category_id: categoryId,
        what_category_does: form.what_category_does,
        marketing_task: form.marketing_task,
        important_limitation: form.important_limitation,
        human_review_situation: form.human_review_situation,
      })
      setSavedNotice(`Reflection saved for ${categoryName}. You can revisit and edit anytime.`)
      onSaved(res.reflection, res.progress)
    } catch (err: unknown) {
      const errObj = err as { payload?: { validation_errors?: Record<string, string> }; message?: string }
      if (errObj?.payload?.validation_errors) {
        setErrors(errObj.payload.validation_errors)
      } else {
        setErrors({ general: errObj?.message || "Could not save reflection." })
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Student Reflection: {categoryName}</CardTitle>
        <CardDescription className="text-xs">
          Record your understanding in your own words. Saved to your Module 10 activity record.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">1. What does this tool category do?</label>
            <Textarea
              aria-label="What this tool category does"
              value={form.what_category_does}
              placeholder="Explain in your own words..."
              onChange={(e) => setForm({ ...form, what_category_does: e.target.value })}
            />
            {errors.what_category_does && <p className="mt-1 text-red-600">{errors.what_category_does}</p>}
          </div>
          <div>
            <label className="mb-1 block font-medium">2. One marketing task it can help with</label>
            <Textarea
              aria-label="One marketing task it can help with"
              value={form.marketing_task}
              placeholder="e.g., Drafting GreenLeaf Naturals product descriptions..."
              onChange={(e) => setForm({ ...form, marketing_task: e.target.value })}
            />
            {errors.marketing_task && <p className="mt-1 text-red-600">{errors.marketing_task}</p>}
          </div>
          <div>
            <label className="mb-1 block font-medium">3. One important limitation</label>
            <Textarea
              aria-label="One important limitation"
              value={form.important_limitation}
              placeholder="e.g., May hallucinate product claims or statistics..."
              onChange={(e) => setForm({ ...form, important_limitation: e.target.value })}
            />
            {errors.important_limitation && <p className="mt-1 text-red-600">{errors.important_limitation}</p>}
          </div>
          <div>
            <label className="mb-1 block font-medium">4. One situation where human review is required</label>
            <Textarea
              aria-label="One situation where human review is required"
              value={form.human_review_situation}
              placeholder="e.g., Verifying ingredient facts and brand tone before publishing..."
              onChange={(e) => setForm({ ...form, human_review_situation: e.target.value })}
            />
            {errors.human_review_situation && <p className="mt-1 text-red-600">{errors.human_review_situation}</p>}
          </div>

          {errors.general && <Alert variant="error">{errors.general}</Alert>}
          {savedNotice && <Alert variant="success">{savedNotice}</Alert>}

          <Button type="submit" size="sm" disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : existingReflection ? "Update Reflection" : "Save Reflection"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
