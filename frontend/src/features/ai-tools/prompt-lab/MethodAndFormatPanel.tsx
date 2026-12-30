import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import type { FewShotExample, OutputFormatType, PromptingMethod } from "@/types/promptLab"

const OUTPUT_FORMATS: Array<{ value: OutputFormatType; label: string }> = [
  { value: "plain_text", label: "Plain text" },
  { value: "headings", label: "Headings and sections" },
  { value: "bullets", label: "Bullet points" },
  { value: "table", label: "Table" },
  { value: "json", label: "JSON-style structured output" },
]

export function MethodAndFormatPanel({
  promptingMethod,
  onMethodChange,
  fewShotExamples,
  onExamplesChange,
  outputFormat,
  onFormatChange,
}: {
  promptingMethod: PromptingMethod
  onMethodChange: (m: PromptingMethod) => void
  fewShotExamples: FewShotExample[]
  onExamplesChange: (ex: FewShotExample[]) => void
  outputFormat: OutputFormatType
  onFormatChange: (fmt: OutputFormatType) => void
}) {
  const updateExample = (idx: number, key: keyof FewShotExample, val: string) => {
    const next = fewShotExamples.map((item, i) => (i === idx ? { ...item, [key]: val } : item))
    onExamplesChange(next)
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Sections C & D — Prompting Method & Output Format (Component 5)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="plab-method" className="block text-sm font-semibold text-slate-800">
              Prompting Method
            </label>
            <Select
              id="plab-method"
              value={promptingMethod}
              onChange={(e) => onMethodChange(e.target.value as PromptingMethod)}
              options={[
                { value: "zero_shot", label: "Zero-Shot Prompting (Instructions only)" },
                { value: "few_shot", label: "Few-Shot Prompting (With 2+ examples)" },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="plab-format" className="block text-sm font-semibold text-slate-800">
              5. Output Format
            </label>
            <Select
              id="plab-format"
              value={outputFormat}
              onChange={(e) => onFormatChange(e.target.value as OutputFormatType)}
              options={OUTPUT_FORMATS}
            />
          </div>
        </div>

        {promptingMethod === "few_shot" && (
          <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-700">
                <strong>Few-Shot Examples:</strong> Supply at least 2 input/output examples to teach the AI your exact tone and structure.
              </p>
              {fewShotExamples.length < 5 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onExamplesChange([...fewShotExamples, { input: "", output: "" }])}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Example
                </Button>
              )}
            </div>

            {fewShotExamples.map((ex, idx) => (
              <div key={idx} className="space-y-2 rounded border border-slate-200 bg-white p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Example {idx + 1}</span>
                  {fewShotExamples.length > 2 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onExamplesChange(fewShotExamples.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
                <Input
                  aria-label={`Example ${idx + 1} Input`}
                  placeholder="Sample input..."
                  value={ex.input}
                  onChange={(e) => updateExample(idx, "input", e.target.value)}
                />
                <Input
                  aria-label={`Example ${idx + 1} Output`}
                  placeholder="Expected output..."
                  value={ex.output}
                  onChange={(e) => updateExample(idx, "output", e.target.value)}
                />
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
