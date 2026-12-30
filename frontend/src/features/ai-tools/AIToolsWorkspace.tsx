import { useCallback, useEffect, useState } from "react"
import { Alert } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, ErrorState } from "@/components/ui/state-views"
import { apiClient } from "@/services/apiClient"
import type {
  AIToolCategoryItem,
  AIToolProviderStatus,
  AIToolsWorkspaceProgress,
  StudentAIToolReflectionData,
} from "@/types/aiTools"
import { AIToolCategoryCard } from "./components/AIToolCategoryCard"
import { AIToolCategoryDetail } from "./components/AIToolCategoryDetail"
import { WorkspaceProgress } from "./components/WorkspaceProgress"

export function AIToolsWorkspace() {
  const [categories, setCategories] = useState<AIToolCategoryItem[]>([])
  const [fictionalBusiness, setFictionalBusiness] = useState<Record<string, string> | null>(null)
  const [providerStatus, setProviderStatus] = useState<AIToolProviderStatus | null>(null)
  const [progress, setProgress] = useState<AIToolsWorkspaceProgress | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<AIToolCategoryItem | null>(null)
  const [selectedReflection, setSelectedReflection] = useState<StudentAIToolReflectionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshProgress = useCallback(async () => {
    try {
      const p = await apiClient.getModule10AIProgress()
      setProgress(p)
    } catch {
      // Ignore silent progress refresh errors
    }
  }, [])

  const openCategory = useCallback(
    async (categoryId: string) => {
      setDetailLoading(true)
      setError(null)
      try {
        const res = await apiClient.getModule10AICategoryDetail(categoryId)
        setSelectedCategory(res.category)
        setSelectedReflection(res.reflection)
        setProviderStatus(res.provider_status)
        await refreshProgress()
      } catch (err: unknown) {
        const e = err as { message?: string }
        setError(e?.message || "Could not load category details.")
      } finally {
        setDetailLoading(false)
      }
    },
    [refreshProgress]
  )

  const loadWorkspace = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [catRes, progRes] = await Promise.all([
        apiClient.getModule10AICategories(),
        apiClient.getModule10AIProgress(),
      ])
      setCategories(catRes.categories)
      setFictionalBusiness(catRes.fictional_business)
      setProviderStatus(catRes.provider_status)
      setProgress(progRes)
      if (catRes.categories.length > 0) {
        await openCategory(catRes.categories[0].id)
      }
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e?.message || "Unable to load the AI Tools Exploration Workspace.")
    } finally {
      setLoading(false)
    }
  }, [openCategory])

  useEffect(() => {
    void loadWorkspace()
  }, [loadWorkspace])

  if (loading) {
    return <Skeleton className="h-64 w-full" />
  }

  if (error && categories.length === 0) {
    return <ErrorState title="AI Tools Workspace Unavailable" description={error} actionLabel="Retry" onAction={() => void loadWorkspace()} />
  }

  if (categories.length === 0) {
    return <EmptyState title="No AI Tool Categories Found" description="Categories will appear here once seeded." />
  }

  return (
    <div className="space-y-5">
      <Card className="border-emerald-200 bg-emerald-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Module 10: AI Tools Exploration Workspace</CardTitle>
          <CardDescription className="text-xs">
            Explore 6 AI tool categories using a consistent fictional skincare business.{" "}
            {providerStatus?.label}
          </CardDescription>
        </CardHeader>
        {fictionalBusiness && (
          <CardContent className="text-xs text-slate-700">
            <strong>Fictional Business:</strong> {fictionalBusiness.brand} ({fictionalBusiness.business}) ·{" "}
            <strong>Product:</strong> {fictionalBusiness.product} · <strong>Audience:</strong>{" "}
            {fictionalBusiness.target_audience} · <strong>Objective:</strong> {fictionalBusiness.marketing_objective}
          </CardContent>
        )}
      </Card>

      <WorkspaceProgress progress={progress} providerStatus={providerStatus} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <AIToolCategoryCard
            key={cat.id}
            category={cat}
            selected={selectedCategory?.id === cat.id}
            opened={progress?.opened_category_ids.includes(cat.id) ?? false}
            interacted={progress?.interaction_completed_category_ids.includes(cat.id) ?? false}
            reflected={progress?.reflected_category_ids.includes(cat.id) ?? false}
            onSelect={(id) => void openCategory(id)}
          />
        ))}
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {detailLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        selectedCategory && (
          <AIToolCategoryDetail
            category={selectedCategory}
            reflection={selectedReflection}
            providerStatus={providerStatus}
            onExplored={() => void refreshProgress()}
            onReflectionSaved={(ref, nextProg) => {
              setSelectedReflection(ref)
              setProgress(nextProg)
            }}
          />
        )
      )}
    </div>
  )
}
