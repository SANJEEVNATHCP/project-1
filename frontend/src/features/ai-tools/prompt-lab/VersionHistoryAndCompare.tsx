import { CheckCircle2, GitCompare } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { PromptComparisonData, PromptLabPromptData } from "@/types/promptLab"

export function VersionHistoryAndCompare({
  versions,
  compareV1,
  compareV2,
  onSelectV1,
  onSelectV2,
  onCompare,
  comparison,
  onLoadIntoEditor,
  onSelectFinal,
  busy,
}: {
  versions: PromptLabPromptData[]
  compareV1: string
  compareV2: string
  onSelectV1: (id: string) => void
  onSelectV2: (id: string) => void
  onCompare: () => void
  comparison: PromptComparisonData | null
  onLoadIntoEditor: (p: PromptLabPromptData) => void
  onSelectFinal: (id: string) => void
  busy: boolean
}) {
  if (versions.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Prompt Version History & Comparison</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-slate-500">
          No prompt versions saved for this task yet. Run a demonstration above to save Version 1.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Prompt Version History, Comparison & Final Selection</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          {versions.map((v) => (
            <div
              key={v.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3 text-xs"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">Version {v.version_number}</span>
                  <Badge variant="secondary">{v.prompting_method === "few_shot" ? "Few-Shot" : "Zero-Shot"}</Badge>
                  <Badge variant="secondary">{v.output_format_label}</Badge>
                  <Badge variant={v.overall_score >= 80 ? "success" : "warning"}>{v.overall_score}%</Badge>
                  {v.is_final_selected && <Badge variant="success">Final Prompt</Badge>}
                </div>
                <p className="text-slate-600 line-clamp-1">{v.task_instruction}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => onLoadIntoEditor(v)}>
                  Refine as New Version
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={v.is_final_selected ? "secondary" : "default"}
                  disabled={busy || v.is_final_selected}
                  onClick={() => onSelectFinal(v.id)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {v.is_final_selected ? "Selected Final" : "Select as Final Prompt"}
                </Button>
              </div>
            </div>
          ))}
        </div>

        {versions.length >= 2 && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[160px] flex-1">
                <label htmlFor="compare-v1" className="block text-xs font-medium text-slate-700">
                  Compare Version A
                </label>
                <Select
                  id="compare-v1"
                  value={compareV1}
                  onChange={(e) => onSelectV1(e.target.value)}
                  options={versions.map((v) => ({
                    value: v.id,
                    label: `Version ${v.version_number} (${v.overall_score}%)`,
                  }))}
                />
              </div>
              <div className="min-w-[160px] flex-1">
                <label htmlFor="compare-v2" className="block text-xs font-medium text-slate-700">
                  Compare Version B
                </label>
                <Select
                  id="compare-v2"
                  value={compareV2}
                  onChange={(e) => onSelectV2(e.target.value)}
                  options={versions.map((v) => ({
                    value: v.id,
                    label: `Version ${v.version_number} (${v.overall_score}%)`,
                  }))}
                />
              </div>
              <Button type="button" size="sm" onClick={onCompare} disabled={busy || !compareV1 || !compareV2}>
                <GitCompare className="h-4 w-4" />
                Compare Versions
              </Button>
            </div>

            {comparison && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Comparison</TableHead>
                    <TableHead>Version {comparison.version_1.version_number}</TableHead>
                    <TableHead>Version {comparison.version_2.version_number}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">Prompt Method</TableCell>
                    <TableCell>{comparison.version_1.prompting_method}</TableCell>
                    <TableCell>{comparison.version_2.prompting_method}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Output Format</TableCell>
                    <TableCell>{comparison.version_1.output_format_label}</TableCell>
                    <TableCell>{comparison.version_2.output_format_label}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Overall Evaluation</TableCell>
                    <TableCell>{comparison.version_1.overall_score}%</TableCell>
                    <TableCell>
                      {comparison.version_2.overall_score}% ({comparison.score_delta >= 0 ? "+" : ""}
                      {comparison.score_delta}%)
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Main Strengths</TableCell>
                    <TableCell>{comparison.version_1.evaluation.strengths.join("; ")}</TableCell>
                    <TableCell>{comparison.version_2.evaluation.strengths.join("; ")}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Improvement Areas</TableCell>
                    <TableCell>
                      {[...comparison.version_1.evaluation.missing_info, ...comparison.version_1.evaluation.improvement_suggestions].join("; ") || "None"}
                    </TableCell>
                    <TableCell>
                      {[...comparison.version_2.evaluation.missing_info, ...comparison.version_2.evaluation.improvement_suggestions].join("; ") || "None"}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
