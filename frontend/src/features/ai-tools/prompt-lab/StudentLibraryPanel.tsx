import * as React from "react"
import { Archive, ArrowRight, Copy, Edit3, RotateCcw, Search, Star } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, ErrorState } from "@/components/ui/state-views"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import { ApiError, apiClient } from "@/services/apiClient"
import type {
  FewShotExample,
  OutputFormatType,
  PromptingMethod,
  StudentLibraryEntryData,
  StudentLibraryProgressData,
} from "@/types/promptLab"

export function StudentLibraryPanel({
  refreshToken,
  onReuseInLab,
}: {
  refreshToken: number
  onReuseInLab: (payload: {
    task_id: string | null
    role: string
    task_instruction: string
    context: string
    constraints: string
    output_format: OutputFormatType
    prompting_method: PromptingMethod
    few_shot_examples: FewShotExample[]
  }) => void
}) {
  const { toast } = useToast()
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  const [entries, setEntries] = React.useState<StudentLibraryEntryData[]>([])
  const [progress, setProgress] = React.useState<StudentLibraryProgressData | null>(null)

  const [searchQuery, setSearchQuery] = React.useState("")
  const [category, setCategory] = React.useState("")
  const [sortBy, setSortBy] = React.useState("recent_updated")
  const [favouritesOnly, setFavouritesOnly] = React.useState(false)
  const [showArchived, setShowArchived] = React.useState(false)

  const [selectedEntry, setSelectedEntry] = React.useState<StudentLibraryEntryData | null>(null)
  const [editingEntryId, setEditingEntryId] = React.useState<string | null>(null)
  const [editTitle, setEditTitle] = React.useState("")
  const [editDescription, setEditDescription] = React.useState("")
  const [editTaskInst, setEditTaskInst] = React.useState("")

  const loadLibrary = React.useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const data = await apiClient.getModule11Library({
        category: category || undefined,
        q: searchQuery.trim() || undefined,
        favourites_only: favouritesOnly,
        archived: showArchived,
        sort: sortBy,
      })
      setEntries(data.entries)
      setProgress(data.progress)
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Unable to load My Prompt Library.")
    } finally {
      setLoading(false)
    }
  }, [category, searchQuery, favouritesOnly, showArchived, sortBy, refreshToken])

  React.useEffect(() => {
    void loadLibrary()
  }, [loadLibrary])

  const handleToggleFav = async (entryId: string) => {
    setBusy(true)
    try {
      await apiClient.toggleModule11LibraryFavourite(entryId)
      await loadLibrary()
    } finally {
      setBusy(false)
    }
  }

  const handleDuplicate = async (entryId: string) => {
    setBusy(true)
    try {
      await apiClient.duplicateModule11LibraryEntry(entryId)
      toast({ title: "Prompt duplicated in library", variant: "success" })
      await loadLibrary()
    } finally {
      setBusy(false)
    }
  }

  const handleArchive = async (entryId: string) => {
    setBusy(true)
    try {
      await apiClient.archiveModule11LibraryEntry(entryId)
      toast({ title: "Prompt archived" })
      if (selectedEntry?.id === entryId) setSelectedEntry(null)
      await loadLibrary()
    } finally {
      setBusy(false)
    }
  }

  const handleRestore = async (entryId: string) => {
    setBusy(true)
    try {
      await apiClient.restoreModule11LibraryEntry(entryId)
      toast({ title: "Prompt restored to active library", variant: "success" })
      await loadLibrary()
    } finally {
      setBusy(false)
    }
  }

  const handleReuse = async (entryId: string) => {
    setBusy(true)
    try {
      const res = await apiClient.reuseModule11LibraryEntry(entryId)
      onReuseInLab(res.lab_payload)
      toast({ title: "Loaded prompt into Prompt Engineering Lab", variant: "success" })
    } finally {
      setBusy(false)
    }
  }

  const startEditing = (entry: StudentLibraryEntryData) => {
    setEditingEntryId(entry.id)
    setEditTitle(entry.title)
    setEditDescription(entry.description)
    setEditTaskInst(entry.task_instruction)
  }

  const handleSaveEdit = async () => {
    if (!editingEntryId) return
    setBusy(true)
    try {
      await apiClient.updateModule11LibraryEntry(editingEntryId, {
        title: editTitle,
        description: editDescription,
        task_instruction: editTaskInst,
      })
      toast({ title: "Library entry updated", variant: "success" })
      setEditingEntryId(null)
      await loadLibrary()
    } catch (err) {
      toast({
        title: err instanceof ApiError ? err.message : "Unable to update entry",
        variant: "error",
      })
    } finally {
      setBusy(false)
    }
  }

  if (loading && entries.length === 0) {
    return <Skeleton className="h-48 w-full" />
  }

  if (errorMsg) {
    return (
      <ErrorState
        title="My Prompt Library Unavailable"
        description={errorMsg}
        actionLabel="Retry"
        onAction={() => void loadLibrary()}
      />
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">My Personal Prompt Library</CardTitle>
            {progress && (
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">{progress.active_entries_count} active</Badge>
                <Badge variant="secondary">{progress.favourites_count} favourites</Badge>
                <Badge variant="secondary">{progress.archived_entries_count} archived</Badge>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
              <Input
                aria-label="Search library"
                placeholder="Search title, tags, task..."
                className="pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <Select
              aria-label="Filter library category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { value: "", label: "All Categories" },
                { value: "seo_content", label: "SEO and Content" },
                { value: "social_media", label: "Social Media" },
                { value: "paid_advertising", label: "Paid Advertising" },
                { value: "email_customer", label: "Email & Customer" },
                { value: "marketing_analytics", label: "Marketing Analytics" },
              ]}
            />

            <Select
              aria-label="Sort library"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              options={[
                { value: "recent_updated", label: "Recently Updated" },
                { value: "recent_created", label: "Recently Created" },
                { value: "title_asc", label: "Alphabetical (A-Z)" },
                { value: "favourites", label: "Favourites First" },
              ]}
            />

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={favouritesOnly ? "default" : "outline"}
                onClick={() => setFavouritesOnly((f) => !f)}
              >
                <Star className="h-3.5 w-3.5" />
                Favourites
              </Button>
              <Button
                type="button"
                size="sm"
                variant={showArchived ? "default" : "outline"}
                onClick={() => setShowArchived((a) => !a)}
              >
                <Archive className="h-3.5 w-3.5" />
                {showArchived ? "Viewing Archived" : "Archived"}
              </Button>
            </div>
          </div>

          {entries.length === 0 ? (
            <EmptyState
              title={showArchived ? "No archived prompts" : "Your prompt library is empty"}
              description={
                showArchived
                  ? "Prompts you archive will appear here safely and can be restored anytime."
                  : "Save a prompt from the Prompt Engineering Lab or Template Catalogue to build your personal toolkit."
              }
            />
          ) : (
            <div className="space-y-3">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedEntry(entry)}
                          className="text-sm font-semibold text-slate-900 hover:text-blue-700 cursor-pointer text-left"
                        >
                          {entry.title}
                        </button>
                        <Badge variant="secondary">{entry.category_label}</Badge>
                        <Badge variant="secondary">
                          {entry.prompting_method === "few_shot" ? "Few-Shot" : "Zero-Shot"}
                        </Badge>
                        {entry.is_favourite && <Badge variant="warning">Favourite</Badge>}
                      </div>
                      {entry.description && (
                        <p className="mt-1 text-xs text-slate-600">{entry.description}</p>
                      )}
                      <p className="mt-1 text-[11px] text-slate-400">
                        Updated {new Date(entry.updated_at).toLocaleDateString()}
                        {entry.tags.length > 0 ? ` · Tags: ${entry.tags.join(", ")}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Favourite ${entry.title}`}
                        disabled={busy}
                        onClick={() => void handleToggleFav(entry.id)}
                      >
                        <Star className={`h-3.5 w-3.5 ${entry.is_favourite ? "fill-amber-400 text-amber-500" : ""}`} />
                      </Button>
                      {!entry.is_archived ? (
                        <>
                          <Button type="button" size="sm" variant="outline" onClick={() => startEditing(entry)}>
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void handleDuplicate(entry.id)}>
                            <Copy className="h-3.5 w-3.5" />
                            Duplicate
                          </Button>
                          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void handleArchive(entry.id)}>
                            <Archive className="h-3.5 w-3.5" />
                            Archive
                          </Button>
                          <Button type="button" size="sm" disabled={busy} onClick={() => void handleReuse(entry.id)}>
                            <ArrowRight className="h-3.5 w-3.5" />
                            Reuse in Prompt Lab
                          </Button>
                        </>
                      ) : (
                        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void handleRestore(entry.id)}>
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </Button>
                      )}
                    </div>
                  </div>

                  {editingEntryId === entry.id && (
                    <div className="mt-2 space-y-2 rounded-lg border border-blue-200 bg-blue-50/40 p-3">
                      <Input
                        aria-label="Edit prompt title"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                      />
                      <Input
                        aria-label="Edit prompt description"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder="Optional description"
                      />
                      <Textarea
                        aria-label="Edit task instruction"
                        rows={2}
                        value={editTaskInst}
                        onChange={(e) => setEditTaskInst(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button type="button" size="sm" onClick={() => void handleSaveEdit()} disabled={busy}>
                          Save Changes
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setEditingEntryId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedEntry && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Prompt Detail — {selectedEntry.title}</CardTitle>
              <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedEntry(null)}>
                Close
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-slate-700">
            <p><strong>Role:</strong> {selectedEntry.role}</p>
            <p><strong>Task:</strong> {selectedEntry.task_instruction}</p>
            <p><strong>Context:</strong> {selectedEntry.context}</p>
            <p><strong>Constraints:</strong> {selectedEntry.constraints}</p>
            <p><strong>Output Format:</strong> {selectedEntry.output_format_label}</p>
            <Alert variant="info" title="Reuse Safely">
              Clicking &ldquo;Reuse in Prompt Lab&rdquo; loads this prompt into the laboratory without overwriting your saved library entry or auto-running a demonstration.
            </Alert>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
