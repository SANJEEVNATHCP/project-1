import * as React from "react"
import { Info } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { apiClient } from "@/services/apiClient"
import type { KeywordPerformanceRow, SimulatedSearchTermRow } from "@/types/simulator"

export function MatchTypeGuideCard() {
  return (
    <Card className="border-sky-200 bg-sky-50/40">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm text-sky-950">
          <Info className="h-4 w-4 text-sky-600" />
          Keyword Match Types (Educational Guide)
        </CardTitle>
        <CardDescription className="text-xs text-sky-900">
          Actual ad platform matching behavior can evolve over time; this simulator uses deterministic educational rules.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 text-xs text-sky-950 sm:grid-cols-3">
        <div className="rounded-md bg-white p-2.5 border border-sky-100">
          <p className="font-semibold">Broad match (keyword)</p>
          <p className="text-slate-600">Reaches wide related searches. Highest reach, lowest control.</p>
        </div>
        <div className="rounded-md bg-white p-2.5 border border-sky-100">
          <p className="font-semibold">Phrase match (&quot;keyword&quot;)</p>
          <p className="text-slate-600">Matches searches that include the meaning of your phrase.</p>
        </div>
        <div className="rounded-md bg-white p-2.5 border border-sky-100">
          <p className="font-semibold">Exact match ([keyword])</p>
          <p className="text-slate-600">Matches very close variations with highest buying intent.</p>
        </div>
      </CardContent>
    </Card>
  )
}

export function NegativeKeywordGuideCard() {
  return (
    <Alert variant="info" title="Why Negative Keywords Matter">
      Negative keywords stop your ads from showing on irrelevant searches (like &quot;free&quot;,
      &quot;jobs&quot;, or &quot;pdf&quot;). Reviewing search terms regularly prevents wasted budget
      and improves conversion rate. Assignment target: add 10 negative keywords.
    </Alert>
  )
}

export function SearchTermsAndPerformancePanel() {
  const [searchTerms, setSearchTerms] = React.useState<SimulatedSearchTermRow[]>([])
  const [perfRows, setPerfRows] = React.useState<KeywordPerformanceRow[]>([])

  React.useEffect(() => {
    const load = async () => {
      try {
        const [st, pf] = await Promise.all([
          apiClient.getSimulatedSearchTerms(),
          apiClient.getKeywordPerformance(),
        ])
        setSearchTerms(st.search_terms)
        setPerfRows(pf.rows)
      } catch {
        // Ignore if not ready
      }
    }
    void load()
  }, [])

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-900">Simulated Search-Term Report</h4>
          <Badge variant="secondary">Simulated Data</Badge>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Search Term</TableHead>
              <TableHead>Ad Group</TableHead>
              <TableHead>Outcome</TableHead>
              <TableHead>Explanation</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {searchTerms.map((row, idx) => (
              <TableRow key={idx}>
                <TableCell className="font-medium">{row.search_term}</TableCell>
                <TableCell>{row.ad_group ?? "—"}</TableCell>
                <TableCell>
                  <Badge variant={row.excluded ? "warning" : row.ad_group ? "success" : "secondary"}>
                    {row.excluded ? "Excluded" : row.match_outcome}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs text-slate-600">{row.explanation}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-900">Simulated Keyword Performance</h4>
          <Badge variant="secondary">Simulated Estimates</Badge>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Keyword</TableHead>
              <TableHead>Ad Group</TableHead>
              <TableHead>Impr.</TableHead>
              <TableHead>Clicks</TableHead>
              <TableHead>CTR</TableHead>
              <TableHead>Avg CPC</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Conv.</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {perfRows.map((row, idx) => (
              <TableRow key={idx}>
                <TableCell className="font-medium">{row.keyword} ({row.match_type})</TableCell>
                <TableCell>{row.ad_group}</TableCell>
                <TableCell>{row.impressions}</TableCell>
                <TableCell>{row.clicks}</TableCell>
                <TableCell>{row.ctr_percent}%</TableCell>
                <TableCell>{row.avg_cpc}</TableCell>
                <TableCell>{row.cost}</TableCell>
                <TableCell>{row.conversions}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
