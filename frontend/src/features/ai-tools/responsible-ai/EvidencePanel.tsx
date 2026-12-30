import { FileCheck2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function EvidencePanel({ evidence }: { evidence: string[] }) {
  if (!evidence || evidence.length === 0) return null
  return (
    <Card className="border-sky-200 bg-sky-50/50">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm text-sky-950">
          <FileCheck2 className="h-4 w-4 text-sky-600" />
          Supplied Evidence &amp; Reference Facts
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="list-disc space-y-1 pl-4 text-xs text-sky-950">
          {evidence.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
