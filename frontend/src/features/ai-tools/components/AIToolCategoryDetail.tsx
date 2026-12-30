import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type {
  AIToolCategoryItem,
  AIToolProviderStatus,
  AIToolsWorkspaceProgress,
  StudentAIToolReflectionData,
} from "@/types/aiTools"
import { AIToolCatalogue } from "./AIToolCatalogue"
import { GuidedAIToolInteraction } from "./GuidedAIToolInteraction"
import { StudentReflectionForm } from "./StudentReflectionForm"
import { ToolLimitationPanel } from "./ToolLimitationPanel"

export function AIToolCategoryDetail({
  category,
  reflection,
  providerStatus,
  onExplored,
  onReflectionSaved,
}: {
  category: AIToolCategoryItem
  reflection: StudentAIToolReflectionData | null
  providerStatus: AIToolProviderStatus | null
  onExplored: () => void
  onReflectionSaved: (reflection: StudentAIToolReflectionData, progress: AIToolsWorkspaceProgress) => void
}) {
  const [selectedToolId, setSelectedToolId] = useState<string | undefined>(category.tools?.[0]?.id)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">{category.name}</CardTitle>
            <Badge variant="outline">Category {category.order_index} of 6</Badge>
          </div>
          <CardDescription className="text-xs">{category.introduction}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-slate-700">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded border bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">What This Category Does</p>
              <p className="mt-1">{category.what_it_does}</p>
            </div>
            <div className="rounded border bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">How Marketers Use It</p>
              <p className="mt-1">{category.how_marketers_use_it}</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <p className="font-semibold text-slate-900">Common Business Applications</p>
              <ul className="mt-1 list-disc pl-4">
                {category.common_applications.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Main Capabilities</p>
              <ul className="mt-1 list-disc pl-4">
                {category.capabilities.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Strengths</p>
              <ul className="mt-1 list-disc pl-4">
                {category.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <ToolLimitationPanel
        limitations={category.limitations}
        appropriateSituations={category.appropriate_situations}
        humanReviewSituations={category.human_review_situations}
      />

      <AIToolCatalogue
        tools={category.tools || []}
        selectedToolId={selectedToolId}
        onSelectTool={(t) => setSelectedToolId(t.id)}
      />

      <GuidedAIToolInteraction
        category={category}
        selectedToolId={selectedToolId}
        providerStatus={providerStatus}
        onExplored={onExplored}
      />

      <StudentReflectionForm
        categoryId={category.id}
        categoryName={category.name}
        existingReflection={reflection}
        onSaved={onReflectionSaved}
      />
    </div>
  )
}
