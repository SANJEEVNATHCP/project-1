import { useEffect, useState } from "react"
import { Play } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { apiClient } from "@/services/apiClient"
import type { AIToolCategoryItem, AIToolExploreResponse, AIToolProviderStatus } from "@/types/aiTools"
import { DemoResponsePanel } from "./DemoResponsePanel"

export function GuidedAIToolInteraction({
  category,
  selectedToolId,
  providerStatus,
  onExplored,
}: {
  category: AIToolCategoryItem
  selectedToolId?: string
  providerStatus: AIToolProviderStatus | null
  onExplored: () => void
}) {
  const [promptText, setPromptText] = useState(category.guided_example?.request_prompt || "")
  const [result, setResult] = useState<AIToolExploreResponse | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPromptText(category.guided_example?.request_prompt || "")
    setResult(null)
    setError(null)
  }, [category.id, category.guided_example?.request_prompt])

  const handleRunDemo = async () => {
    setError(null)
    if (promptText.trim().length < 5) {
      setError("Enter a request of at least 5 characters.")
      return
    }
    setRunning(true)
    try {
      const res = await apiClient.exploreModule10AITool({
        category_id: category.id,
        prompt_text: promptText.trim(),
        tool_id: selectedToolId,
        mode: "demo",
      })
      setResult(res)
      onExplored()
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e?.message || "Could not run guided exploration.")
    } finally {
      setRunning(false)
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">Guided Sample Interaction (GreenLeaf Naturals)</CardTitle>
          <Badge variant="outline">
            {providerStatus?.live_available ? "Live / Demo Available" : "Demo Mode Active"}
          </Badge>
        </div>
        <CardDescription className="text-xs">{category.guided_example?.purpose}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Example Request (editable for GreenLeaf Naturals — Aloe Vera Face Gel)
          </label>
          <Textarea
            aria-label="Guided AI Tool Request"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
          />
        </div>
        {error && <Alert variant="error">{error}</Alert>}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" onClick={handleRunDemo} disabled={running}>
            <Play className="h-3.5 w-3.5" />
            {running ? "Generating Demo Output..." : "Run Guided Demo"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setPromptText(category.guided_example?.request_prompt || "")}
          >
            Reset Default Request
          </Button>
        </div>
        {result && <DemoResponsePanel result={result} />}
      </CardContent>
    </Card>
  )
}
