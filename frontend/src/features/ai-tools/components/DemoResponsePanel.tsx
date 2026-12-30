import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { AIToolExploreResponse } from "@/types/aiTools"

export function DemoResponsePanel({ result }: { result: AIToolExploreResponse }) {
  return (
    <Card className="border-indigo-200 bg-indigo-50/40">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">Sample Exploration Output</CardTitle>
          <Badge variant="secondary">{result.is_demo_output ? "Simulated Demo Output" : "Live Provider Output"}</Badge>
        </div>
        <CardDescription className="text-xs">{result.disclaimer}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <pre className="whitespace-pre-wrap rounded-lg border bg-white p-3 font-sans text-slate-800">
          {result.response_text}
        </pre>
        {result.demonstrates && (
          <p className="text-slate-700">
            <strong>What this demonstrates:</strong> {result.demonstrates}
          </p>
        )}
        {result.weaknesses.length > 0 && (
          <div>
            <p className="font-semibold text-amber-900">Possible Weaknesses to Watch For</p>
            <ul className="mt-1 list-disc pl-4 text-amber-800">
              {result.weaknesses.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}
        {result.reflection_prompt && (
          <p className="rounded border border-indigo-200 bg-white p-2 text-indigo-900">
            <strong>Think &amp; Reflect:</strong> {result.reflection_prompt}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
