import { useState } from "react"
import { BookOpen } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/state-views"
import type { AIToolCatalogueItem } from "@/types/aiTools"
import { AIToolInformationPanel } from "./AIToolInformationPanel"

export function AIToolCatalogue({
  tools,
  selectedToolId,
  onSelectTool,
}: {
  tools: AIToolCatalogueItem[]
  selectedToolId?: string
  onSelectTool?: (tool: AIToolCatalogueItem) => void
}) {
  const [activeId, setActiveId] = useState<string>(selectedToolId || tools[0]?.id || "")
  const currentTool = tools.find((t) => t.id === (selectedToolId ?? activeId)) ?? tools[0]

  if (tools.length === 0) {
    return (
      <EmptyState
        title="No catalogue tools available"
        description="Example AI tools for this category will appear here once published."
      />
    )
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <BookOpen className="h-4 w-4 text-blue-600" />
          AI Tool Information Catalogue
        </CardTitle>
        <CardDescription className="text-xs">
          Inspect example tools, capabilities, limitations, and privacy considerations.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {tools.map((t) => {
            const isActive = currentTool?.id === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveId(t.id)
                  onSelectTool?.(t)
                }}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-blue-600 bg-blue-50 text-blue-800"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t.name}
              </button>
            )
          })}
        </div>
        {currentTool && <AIToolInformationPanel tool={currentTool} />}
      </CardContent>
    </Card>
  )
}
