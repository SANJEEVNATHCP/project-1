import { useEffect, useState } from "react"
import { useAuth } from "@/app/AuthContext"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { apiClient } from "@/services/apiClient"
import type { BusinessScenarioInfo, ScenarioDatasetInfo } from "../types"

/** Admin-only scenario/dataset administration (Prompt 27 §8): create scenario,
 *  publish, upload CSV dataset versions. Backend enforces admin/instructor. */
export function AdminScenariosPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === "admin" || user?.role === "instructor"
  const [scenarios, setScenarios] = useState<BusinessScenarioInfo[]>([])
  const [datasets, setDatasets] = useState<ScenarioDatasetInfo[]>([])
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [csvSlug, setCsvSlug] = useState("m01-market-basics")
  const [csvText, setCsvText] = useState("")

  const load = () => {
    apiClient.getAdminScenarios().then((r) => setScenarios(r.scenarios)).catch((e) => setError(e instanceof Error ? e.message : "Forbidden"))
    apiClient.getAdminDatasets().then((r) => setDatasets(r.datasets)).catch(() => undefined)
  }
  useEffect(() => { if (isAdmin) load() }, [isAdmin])

  if (!isAdmin) return <div className="p-6"><p className="text-sm text-slate-500">Administrator access required.</p></div>

  const create = async () => {
    setError(null)
    try { await apiClient.createAdminScenario({ slug: name.toLowerCase().replace(/\s+/g, "-"), business_name: name, category: "local_service", module_number: 1 }); setName(""); load() }
    catch (e) { setError(e instanceof Error ? e.message : "Create failed") }
  }
  const upload = async () => {
    setError(null)
    try { await apiClient.uploadDatasetCsv(csvSlug, csvText); setCsvText(""); load() }
    catch (e) { setError(e instanceof Error ? e.message : "Upload failed") }
  }

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-bold">Scenarios &amp; Datasets</h1>
      {error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <Card>
        <CardHeader><CardTitle className="text-base">Create scenario (draft)</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-end gap-2">
          <Input aria-label="Business name" placeholder="Business name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="button" onClick={() => { void create() }} disabled={!name}>Create</Button>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {scenarios.map((s) => (
          <Card key={s.slug}>
            <CardHeader><CardTitle className="text-base">{s.business_name}</CardTitle>
              <p className="text-xs text-slate-500">{s.category} · Module {s.module_number ?? "—"} · v{s.version}</p></CardHeader>
            <CardContent className="flex items-center gap-2">
              <Badge variant="secondary">{s.status}</Badge>
              {s.status !== "published" && (
                <Button type="button" size="sm" variant="outline" onClick={() => { void apiClient.publishAdminScenario(s.slug).then(load) }}>Publish</Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Datasets ({datasets.filter((d) => d.status === "published").length} published)</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {datasets.map((d) => (
            <p key={`${d.slug}-${d.version}`}>{d.slug} · Module {d.module_number} · v{d.version} · {d.record_count} records · <Badge variant="secondary">{d.status}</Badge></p>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Upload new dataset version (CSV)</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Input aria-label="Dataset slug" value={csvSlug} onChange={(e) => setCsvSlug(e.target.value)} />
          <label htmlFor="csv-upload" className="text-sm font-medium">CSV content</label>
          <textarea id="csv-upload" rows={4} value={csvText} onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            placeholder={"item,detail,value\ntarget,Goal,150"} />
          <Button type="button" onClick={() => { void upload() }} disabled={!csvText}>Upload as new version</Button>
        </CardContent>
      </Card>
    </div>
  )
}
