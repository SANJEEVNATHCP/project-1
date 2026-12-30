import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"

export interface FiveComponentValues {
  role: string
  task_instruction: string
  context: string
  constraints: string
}

const FIELDS: Array<{
  key: keyof FiveComponentValues
  label: string
  hint: string
  placeholder: string
}> = [
  {
    key: "role",
    label: "1. Role",
    hint: "What expertise or persona should the AI adopt?",
    placeholder: "You are an experienced digital marketing content writer.",
  },
  {
    key: "task_instruction",
    label: "2. Task",
    hint: "What exact deliverable should the AI create?",
    placeholder: "Write a product description for GreenLeaf Naturals Aloe Vera Face Gel.",
  },
  {
    key: "context",
    label: "3. Context",
    hint: "What brand, product, and audience background does the AI need?",
    placeholder: "GreenLeaf Naturals sells botanical skincare to adults seeking lightweight daily hydration.",
  },
  {
    key: "constraints",
    label: "4. Constraints",
    hint: "What rules, limits, and safety boundaries must the AI follow?",
    placeholder: "Use simple language. Max 100 words. Avoid unsupported medical claims.",
  },
]

export function FiveComponentBuilder({
  values,
  onChange,
  onLoadStarter,
  onLoadWeakExample,
}: {
  values: FiveComponentValues
  onChange: (next: FiveComponentValues) => void
  onLoadStarter: () => void
  onLoadWeakExample: () => void
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Section B — Five-Component Prompt Builder</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={onLoadWeakExample}>
              Load Weak Draft
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={onLoadStarter}>
              Load Task Starter
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {FIELDS.map((field) => (
          <div key={field.key} className="space-y-1">
            <label htmlFor={`plab-${field.key}`} className="block text-sm font-semibold text-slate-800">
              {field.label}
            </label>
            <p className="text-xs text-slate-500">{field.hint}</p>
            <Textarea
              id={`plab-${field.key}`}
              rows={2}
              value={values[field.key]}
              placeholder={field.placeholder}
              onChange={(e) => onChange({ ...values, [field.key]: e.target.value })}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
