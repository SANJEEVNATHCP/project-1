import { useCallback, useEffect, useRef, useState } from "react"
import { simulationApi } from "../services/simulationApi"

export type SaveStatus = "saved" | "unsaved" | "saving" | "local_only" | "error"

const key = (slug: string) => `sim-draft:${slug}`

interface DraftShape { inputs: Record<string, unknown>; step: number; savedAt: number }

function loadLocal(slug: string): DraftShape | null {
  try {
    const raw = localStorage.getItem(key(slug))
    return raw ? (JSON.parse(raw) as DraftShape) : null
  } catch { return null }
}

/**
 * Draft state (Prompt 26 §4), kept separate from execution history:
 * - Autosaves to localStorage (debounced) so a refresh restores inputs + step.
 * - Manual/backend save writes the in-progress draft execution via the engine
 *   (`start` + `inputs` endpoints) — never creates a completed execution record.
 * - Local draft takes precedence on load; backend save is best-effort.
 */
export function useSimulationDraft(slug: string, defaults: Record<string, unknown>) {
  const initial = useRef<DraftShape | null>(null)
  if (initial.current === null) initial.current = loadLocal(slug)
  const [inputs, setInputs] = useState<Record<string, unknown>>(
    () => initial.current?.inputs ?? defaults,
  )
  const [step, setStep] = useState(() => initial.current?.step ?? 0)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved")
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Merge freshly-arriving defaults under restored inputs (first load only).
  const defaultsApplied = useRef(false)
  useEffect(() => {
    if (defaultsApplied.current) return
    defaultsApplied.current = true
    if (!initial.current) setInputs((cur) => ({ ...defaults, ...cur }))
  }, [defaults])

  const persistLocal = useCallback((nextInputs: Record<string, unknown>, nextStep: number) => {
    try { localStorage.setItem(key(slug), JSON.stringify({ inputs: nextInputs, step: nextStep, savedAt: Date.now() } satisfies DraftShape)) } catch { /* storage full/blocked */ }
  }, [slug])

  const updateInputs = useCallback((patch: Record<string, unknown>) => {
    setInputs((cur) => {
      const next = { ...cur, ...patch }
      setSaveStatus("unsaved")
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => { persistLocal(next, step); setSaveStatus("local_only") }, 400)
      return next
    })
  }, [persistLocal, step])

  const changeStep = useCallback((next: number) => {
    setStep(next)
    setInputs((cur) => { persistLocal(cur, next); return cur })
  }, [persistLocal])

  const saveToBackend = useCallback(async () => {
    setSaveStatus("saving")
    try {
      const draft = await simulationApi.start(slug)
      await simulationApi.saveInputs(draft.id, inputs)
      persistLocal(inputs, step)
      setSaveStatus("saved")
      return draft.id
    } catch {
      persistLocal(inputs, step)
      setSaveStatus("local_only")
      return null
    }
  }, [slug, inputs, step, persistLocal])

  const clearDraft = useCallback(() => {
    try { localStorage.removeItem(key(slug)) } catch { /* noop */ }
  }, [slug])

  return { inputs, setInputs: updateInputs, step, changeStep, saveStatus, setSaveStatus, saveToBackend, clearDraft }
}
