import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { ComparisonOutputItem } from "@/types/aiTools"

export function ComparisonOutputCard({ output }: { output: ComparisonOutputItem }) {
  return (
    <Card className="border-slate-200">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">{output.label}</CardTitle>
          <Badge variant="secondary">Simulated Example</Badge>
        </div>
        <CardDescription className="text-[11px]">{output.disclaimer}</CardDescription>
      </CardHeader>
      <CardContent>
        <pre className="whitespace-pre-wrap rounded-lg border bg-slate-50 p-3 font-sans text-xs text-slate-800">
          {output.content_text}
        </pre>
      </CardContent>
    </Card>
  )
}
