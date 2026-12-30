import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { PromptLabTaskData } from "@/types/promptLab"

export function TaskSelectorPanel({
  tasks,
  selectedTaskId,
  onSelectTask,
}: {
  tasks: PromptLabTaskData[]
  selectedTaskId: string
  onSelectTask: (task: PromptLabTaskData) => void
}) {
  const activeTask = tasks.find((t) => t.id === selectedTaskId) ?? tasks[0]

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Section A — Select a Marketing Task (GreenLeaf Naturals)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {tasks.map((task) => {
            const isSelected = task.id === selectedTaskId
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => onSelectTask(task)}
                className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "border-blue-600 bg-blue-50 text-blue-950"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-slate-500">{task.channel}</span>
                  {task.final_prompt_id ? (
                    <Badge variant="success">Finalized</Badge>
                  ) : task.saved_versions_count > 0 ? (
                    <Badge variant="secondary">{task.saved_versions_count}v</Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-sm font-semibold">{task.title}</p>
              </button>
            )
          })}
        </div>

        {activeTask && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1.5">
            <p><strong>Channel:</strong> {activeTask.channel}</p>
            <p><strong>Business Objective:</strong> {activeTask.business_objective}</p>
            <p><strong>Target Audience:</strong> {activeTask.target_audience}</p>
            <p><strong>Business Context:</strong> {activeTask.business_context}</p>
            <p><strong>Expected Output:</strong> {activeTask.expected_output}</p>
            <div>
              <strong>Task Constraints:</strong>
              <ul className="mt-1 list-disc pl-5 space-y-0.5">
                {activeTask.constraints.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
