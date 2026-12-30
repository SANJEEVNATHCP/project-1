import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { AIToolCatalogueItem } from "@/types/aiTools"

export function AIToolInformationPanel({ tool }: { tool: AIToolCatalogueItem }) {
  return (
    <Card className="border-slate-200">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">{tool.name}</CardTitle>
          <Badge variant={tool.integration_status === "live_configured" ? "success" : "secondary"}>
            {tool.integration_status_label}
          </Badge>
        </div>
        <CardDescription className="text-xs">{tool.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-slate-700">
        <p>
          <strong>Main purpose:</strong> {tool.main_purpose}
        </p>
        <p>
          <strong>Example use case:</strong> {tool.example_use_case}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-slate-800">Capabilities &amp; Applications</p>
            <ul className="mt-1 list-disc pl-4">
              {tool.capabilities.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Strengths &amp; Limitations</p>
            <ul className="mt-1 list-disc pl-4">
              {tool.strengths.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
              {tool.limitations.map((l, i) => (
                <li key={`l-${i}`} className="text-amber-800">
                  Limitation: {l}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="rounded bg-slate-50 p-2 text-slate-600">
          <strong>Data privacy note:</strong> {tool.privacy_considerations}
        </p>
      </CardContent>
    </Card>
  )
}
